import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/cart - Kullanıcının sepetini getir (filtreli)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    // Query parametreleri
    const { searchParams } = new URL(request.url)
    const productGroup = searchParams.get("productGroup")
    const gender = searchParams.get("gender")

    // Sepeti bul veya oluştur
    let cart
    try {
      cart = await prisma.cart.findUnique({
        where: {
          userId_seasonId: {
            userId: session.user.id,
            seasonId: session.seasonId,
          },
        },
        include: {
          items: {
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
          },
        },
      })
    } catch (error: any) {
      // Eğer tablo yoksa boş sepet döndür
      if (error.code === 'P2021' || error.message?.includes('does not exist')) {
        return NextResponse.json({
          id: '',
          userId: session.user.id,
          seasonId: session.seasonId,
          items: [],
          filteredItems: [],
          summary: {
            byVertical: {},
            totalQuantity: 0,
            totalBAF: 0,
            totalPSF: 0,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      }
      throw error
    }

    if (!cart) {
      // Sepet yoksa oluştur
      try {
        cart = await prisma.cart.create({
          data: {
            userId: session.user.id,
            seasonId: session.seasonId,
          },
          include: {
            items: {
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
            },
          },
        })
      } catch (error: any) {
        // Eğer tablo yoksa boş sepet döndür
        if (error.code === 'P2021' || error.message?.includes('does not exist')) {
          return NextResponse.json({
            id: '',
            userId: session.user.id,
            seasonId: session.seasonId,
            items: [],
            filteredItems: [],
            summary: {
              byVertical: {},
              totalQuantity: 0,
              totalBAF: 0,
              totalPSF: 0,
            },
            createdAt: new Date(),
            updatedAt: new Date(),
          })
        }
        throw error
      }
    }

    // Filtreleme uygula
    let filteredItems = cart.items
    if (productGroup) {
      filteredItems = filteredItems.filter(
        (item: any) => item.product.productGroup === productGroup
      )
    }
    if (gender) {
      filteredItems = filteredItems.filter(
        (item: any) => item.product.gender === gender
      )
    }

    // Özet hesaplama - Product Vertical bazında
    const summary: {
      byVertical: Record<string, {
        quantity: number
        bafTotal: number
        psfTotal: number
      }>
      totalQuantity: number
      totalBAF: number
      totalPSF: number
    } = {
      byVertical: {},
      totalQuantity: 0,
      totalBAF: 0,
      totalPSF: 0,
    }

    for (const item of cart.items) {
      const vertical = item.product.productVertical || "Diğer"
      
      // ProductPrice'tan BAF ve PSF fiyatlarını bul (currency'ye göre)
      const prices = item.product.productPrices || []
      const bafPriceRecord = prices.find((p: any) => p.currency === "BAF" || p.currency === "BAF Euro" || p.currency === "BAF Dolar")
      const psfPriceRecord = prices.find((p: any) => p.currency === "PSF" || p.currency === "PSF Euro" || p.currency === "PSF Dolar" || p.currency === "PSF TRY")
      
      // Decimal değerleri number'a çevir
      const bafPrice = bafPriceRecord ? parseFloat(bafPriceRecord.price.toString()) : 0
      const psfPrice = psfPriceRecord ? parseFloat(psfPriceRecord.price.toString()) : 0
      const quantity = item.quantity
      
      // Debug: Fiyat bilgilerini logla
      if (bafPrice === 0 && psfPrice === 0 && prices.length > 0) {
        console.log(`[Cart API] Ürün ${item.product.code} için fiyat formatı kontrol edilmeli. Mevcut fiyatlar:`, prices.map((p: any) => ({ currency: p.currency, price: p.price })))
      }

      // Asorti miktarı hesapla
      let assortmentQuantity = 0
      if (item.assortment?.items) {
        assortmentQuantity = item.assortment.items.reduce((sum: number, i: any) => sum + i.quantity, 0)
      } else if (item.userAssortment?.items) {
        assortmentQuantity = item.userAssortment.items.reduce((sum: number, i: any) => sum + i.quantity, 0)
      }
      
      const totalItemQuantity = assortmentQuantity > 0 ? assortmentQuantity * quantity : quantity

      if (!summary.byVertical[vertical]) {
        summary.byVertical[vertical] = {
          quantity: 0,
          bafTotal: 0,
          psfTotal: 0,
        }
      }

      summary.byVertical[vertical].quantity += totalItemQuantity
      summary.byVertical[vertical].bafTotal += bafPrice * totalItemQuantity
      summary.byVertical[vertical].psfTotal += psfPrice * totalItemQuantity

      summary.totalQuantity += totalItemQuantity
      summary.totalBAF += bafPrice * totalItemQuantity
      summary.totalPSF += psfPrice * totalItemQuantity
    }

    // Filtreleme seçenekleri için unique değerleri hesapla
    const filterOptions = {
      productGroups: [...new Set(cart.items.map((item: any) => item.product.productGroup).filter(Boolean))],
      genders: [...new Set(cart.items.map((item: any) => item.product.gender).filter(Boolean))],
    }

    return NextResponse.json({
      ...cart,
      filteredItems,
      summary,
      filterOptions,
    })
  } catch (error: any) {
    console.error("Sepet getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// DELETE /api/customer/cart - Sepeti temizle
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    // Sepeti bul ve sil (items cascade ile silinecek)
    await prisma.cart.deleteMany({
      where: {
        userId: session.user.id,
        seasonId: session.seasonId,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Sepet temizleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
