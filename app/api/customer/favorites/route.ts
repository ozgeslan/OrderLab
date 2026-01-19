import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/favorites - Favori ürünleri product group bazında gruplu getir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let favorites
    try {
      favorites = await prisma.favorite.findMany({
        where: {
          userId: session.user.id,
        },
        include: {
          product: {
            include: session.seasonId
              ? {
                  productPrices: {
                    where: {
                      seasonId: session.seasonId,
                    },
                  },
                }
              : {
                  productPrices: true,
                },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      })
    } catch (error: any) {
      // Eğer tablo yoksa boş liste döndür
      if (error.code === 'P2021' || error.message?.includes('does not exist')) {
        return NextResponse.json({ grouped: {}, total: 0 })
      }
      throw error
    }

    // Product group bazında grupla
    const grouped: Record<string, any[]> = {}
    
    for (const favorite of favorites) {
      const productGroup = favorite.product.productGroup || "Diğer"
      
      if (!grouped[productGroup]) {
        grouped[productGroup] = []
      }
      
      // Fiyat bilgilerini düzenle
      const price = favorite.product.productPrices?.[0]
      
      grouped[productGroup].push({
        id: favorite.id,
        productId: favorite.product.id,
        createdAt: favorite.createdAt,
        product: {
          id: favorite.product.id,
          code: favorite.product.code,
          name: favorite.product.name,
          productGroup: favorite.product.productGroup,
          productCategory: favorite.product.productCategory,
          gender: favorite.product.gender,
          productVertical: favorite.product.productVertical,
          image: favorite.product.imageUrl || favorite.product.image || null,
          recommendedAssortment: favorite.product.recommendedAssortment,
          range: favorite.product.range,
          bafPrice: price?.bafPrice || null,
          psfPrice: price?.psfPrice || null,
        },
      })
    }

    return NextResponse.json({
      grouped,
      total: favorites.length,
    })
  } catch (error: any) {
    console.error("Favori ürünler getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST /api/customer/favorites - Favoriye ekle
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { productId } = body

    if (!productId) {
      return NextResponse.json({ error: "Ürün ID zorunludur" }, { status: 400 })
    }

    // Favori zaten var mı kontrol et
    const existing = await prisma.favorite.findUnique({
      where: {
        userId_productId: {
          userId: session.user.id,
          productId,
        },
      },
    })

    if (existing) {
      return NextResponse.json(existing)
    }

    // Favori oluştur
    const favorite = await prisma.favorite.create({
      data: {
        userId: session.user.id,
        productId,
      },
      include: {
        product: {
          include: session.seasonId
            ? {
                productPrices: {
                  where: {
                    seasonId: session.seasonId,
                  },
                },
              }
            : {
                productPrices: true,
              },
        },
      },
    })

    return NextResponse.json(favorite, { status: 201 })
  } catch (error: any) {
    console.error("Favori ekleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
