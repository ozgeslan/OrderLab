import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// POST /api/customer/favorites/bulk-to-cart - Favori ürünleri toplu sepete ekle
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
    const { productIds, productGroup } = body

    // Eğer productIds verilmişse o ürünleri, yoksa productGroup'a göre tüm favorileri al
    let favoriteProducts: string[] = []

    if (productIds && Array.isArray(productIds) && productIds.length > 0) {
      favoriteProducts = productIds
    } else if (productGroup) {
      // Product group'a göre tüm favorileri al
      const favorites = await prisma.favorite.findMany({
        where: {
          userId: session.user.id,
          product: {
            productGroup: productGroup,
          },
        },
        select: {
          productId: true,
        },
      })
      favoriteProducts = favorites.map((f) => f.productId)
    } else {
      return NextResponse.json({ error: "productIds veya productGroup zorunludur" }, { status: 400 })
    }

    if (favoriteProducts.length === 0) {
      return NextResponse.json({ error: "Eklenecek ürün bulunamadı" }, { status: 400 })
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

    // Her ürün için sepete ekle (önerilen asorti ile)
    const addedItems = []
    const errors = []

    for (const productId of favoriteProducts) {
      try {
        // Ürünün önerilen asortisini bul
        const product = await prisma.product.findUnique({
          where: { id: productId },
          select: {
            id: true,
            code: true,
            recommendedAssortment: true,
          },
        })

        if (!product) {
          errors.push({ productId, error: "Ürün bulunamadı" })
          continue
        }

        // Önerilen asortiye göre assortmentId bul
        let assortmentId: string | null = null
        if (product.recommendedAssortment) {
          const assortment = await prisma.assortment.findFirst({
            where: { code: product.recommendedAssortment },
          })
          if (assortment) {
            assortmentId = assortment.id
          }
        }

        // Sepete ekle - aynı ürün varsa kontrol et
        const existingItem = await prisma.cartItem.findFirst({
          where: {
            cartId: cart.id,
            productId: productId,
          },
        })

        if (existingItem) {
          // Zaten sepette, miktarı artır
          await prisma.cartItem.update({
            where: { id: existingItem.id },
            data: {
              quantity: existingItem.quantity + 1,
            },
          })
          addedItems.push({ productId, updated: true })
        } else {
          // Yeni ekle
          await prisma.cartItem.create({
            data: {
              cartId: cart.id,
              productId: productId,
              assortmentId: assortmentId,
              quantity: 1,
              addedBy: "user",
            },
          })
          addedItems.push({ productId, added: true })
        }
      } catch (err: any) {
        errors.push({ productId, error: err.message })
      }
    }

    return NextResponse.json({
      success: true,
      addedCount: addedItems.length,
      errors: errors.length > 0 ? errors : undefined,
      message: `${addedItems.length} ürün sepete eklendi`,
    })
  } catch (error: any) {
    console.error("Toplu sepete ekleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
