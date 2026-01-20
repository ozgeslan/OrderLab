import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// POST /api/customer/cart/items - Sepete ürün ekle
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const body = await request.json()
    const { productId, assortmentId, userAssortmentId, locationId, quantity, addedBy = "user" } = body

    if (!productId) {
      return NextResponse.json({ error: "Ürün ID zorunludur" }, { status: 400 })
    }

    // Ürünü getir (minimum asorti kontrolü için)
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        recommendedAssortment: true,
      },
    })

    if (!product) {
      return NextResponse.json({ error: "Ürün bulunamadı" }, { status: 404 })
    }

    // Lokasyon bazlı segment kontrolü (customer rolü için)
    if (locationId && session.user.role === "customer") {
      // Seçilen lokasyonun segment'lerini kontrol et
      const location = await prisma.customer.findUnique({
        where: { id: locationId },
        include: {
          customerSegments: {
            select: {
              segmentId: true,
            },
          },
        },
      })

      if (location) {
        const locationSegmentIds = new Set(
          location.customerSegments.map((cs) => cs.segmentId)
        )

        // Ürünün segment'lerini kontrol et
        const productSegments = await prisma.productSegment.findMany({
          where: {
            productId: productId,
            seasonId: session.seasonId,
          },
          select: {
            segmentId: true,
          },
        })

        const productSegmentIds = new Set(productSegments.map((ps) => ps.segmentId))

        // Eğer ürünün segment'i varsa ve lokasyonun segment'i yoksa veya eşleşme yoksa hata döndür
        if (productSegmentIds.size > 0) {
          const hasMatchingSegment = Array.from(locationSegmentIds).some((id) =>
            productSegmentIds.has(id)
          )

          if (!hasMatchingSegment) {
            return NextResponse.json(
              {
                error:
                  "Seçilen lokasyonun bu ürüne erişim yetkisi yok. Ürün segment'leri ile lokasyon segment'leri eşleşmiyor.",
              },
              { status: 403 }
            )
          }
        }
      } else {
        return NextResponse.json(
          { error: "Seçilen lokasyon bulunamadı" },
          { status: 404 }
        )
      }
    }

    // Kendin Yarat (userAssortment) için minimum asorti kontrolü
    if (userAssortmentId) {
      const userAssortment = await prisma.userAssortment.findUnique({
        where: { id: userAssortmentId },
        include: { items: true },
      })

      if (userAssortment) {
        const totalQuantity = userAssortment.items.reduce((sum, item) => sum + item.quantity, 0)
        
        // Minimum asorti miktarını bul
        if (product.recommendedAssortment) {
          const assortment = await prisma.assortment.findFirst({
            where: { code: product.recommendedAssortment },
            include: { items: true },
          })
          
          if (assortment) {
            const minQuantity = assortment.items.reduce((sum, item) => sum + item.quantity, 0)
            if (totalQuantity > 0 && totalQuantity < minQuantity) {
              return NextResponse.json(
                { error: `Toplam miktar (${totalQuantity}) minimum asorti miktarından (${minQuantity}) az` },
                { status: 400 }
              )
            }
          }
        }
      }
    }

    // Sepeti bul veya oluştur
    let cart = await prisma.cart.findUnique({
      where: {
        userId_seasonId: {
          userId: session.user.id,
          seasonId: session.seasonId,
        },
      },
    })

    if (!cart) {
      cart = await prisma.cart.create({
        data: {
          userId: session.user.id,
          seasonId: session.seasonId,
        },
      })
    }

    // Sepet öğesini oluştur
    const cartItem = await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId,
        assortmentId: assortmentId || null,
        userAssortmentId: userAssortmentId || null,
        locationId: locationId || null,
        quantity: quantity || 1,
        addedBy: addedBy === "sales" ? "sales" : "user",
      },
      include: {
        product: {
          include: {
            productPrices: {
              where: {
                seasonId: session.seasonId,
              },
            },
          },
        },
        assortment: {
          include: {
            items: true,
          },
        },
        userAssortment: {
          include: {
            items: true,
          },
        },
        location: true,
      },
    })

    return NextResponse.json(cartItem, { status: 201 })
  } catch (error: any) {
    console.error("Sepete ürün ekleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
