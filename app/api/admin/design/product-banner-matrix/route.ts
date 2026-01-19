import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET: Tüm aktif banner'ları ve ürünleri getir (tablo formatı için)
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Aktif banner'ları getir
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
    })

    // Tüm aktif ürünleri getir
    const products = await prisma.product.findMany({
      where: { status: "Aktif" },
      select: {
        id: true,
        code: true,
        name: true,
        styleCode: true,
        productGroup: true,
      },
      orderBy: { code: "asc" },
    })

    // Banner-Product ilişkilerini getir
    const bannerProducts = await prisma.bannerProduct.findMany({
      where: {
        banner: { isActive: true },
      },
      select: {
        bannerId: true,
        productId: true,
      },
    })

    // Banner ID -> Product ID Set mapping oluştur
    const bannerProductMap = new Map<string, Set<string>>()
    banners.forEach((banner) => {
      bannerProductMap.set(banner.id, new Set())
    })
    bannerProducts.forEach((bp) => {
      const productSet = bannerProductMap.get(bp.bannerId)
      if (productSet) {
        productSet.add(bp.productId)
      }
    })

    // Matrix formatında veri hazırla
    const matrix = products.map((product) => {
      const row: any = {
        productId: product.id,
        productCode: product.code,
        styleCode: product.styleCode || "",
        productName: product.name,
        productGroup: product.productGroup || "",
        banners: {} as Record<string, boolean>,
      }

      // Her banner için 1/0 değeri
      banners.forEach((banner) => {
        const productSet = bannerProductMap.get(banner.id)
        row.banners[banner.id] = productSet?.has(product.id) || false
      })

      return row
    })

    return NextResponse.json({
      banners,
      products: matrix,
    })
  } catch (error: any) {
    console.error("Product-Banner matrix hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// PUT: Checkbox değişikliklerini kaydet (tek ürün veya toplu)
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { updates } = body // [{ productId, bannerId, value: true/false }, ...]

    if (!updates || !Array.isArray(updates)) {
      return NextResponse.json(
        { error: "Updates array gerekli" },
        { status: 400 }
      )
    }

    // Banner'ları ve grupları getir (isim eşleştirmesi için)
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
    })
    const groups = await prisma.homePageProductGroup.findMany({
      where: { isActive: true },
    })

    // Banner ismi -> HomePageProductGroup ID mapping
    const bannerNameToGroupId = new Map<string, string>()
    banners.forEach((banner) => {
      const matchingGroup = groups.find((g) => g.name === banner.name)
      if (matchingGroup) {
        bannerNameToGroupId.set(banner.id, matchingGroup.id)
      }
    })

    // Her güncelleme için işlem yap
    for (const update of updates) {
      const { productId, bannerId, value } = update

      if (value) {
        // Banner'a ürün ekle
        // Banner ismi ile eşleşen HomePageProductGroup ID'sini bul
        const homepageProductGroupId = bannerNameToGroupId.get(bannerId) || null

        try {
          await prisma.bannerProduct.upsert({
            where: {
              bannerId_productId: {
                bannerId,
                productId,
              },
            },
            create: {
              bannerId,
              productId,
              homepageProductGroupId,
            },
            update: {
              homepageProductGroupId,
            },
          })
        } catch (error: any) {
          // Zaten varsa hata verme
          if (error.code !== "P2002") {
            throw error
          }
        }
      } else {
        // Banner'dan ürünü çıkar
        await prisma.bannerProduct.deleteMany({
          where: {
            bannerId,
            productId,
          },
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Product-Banner matrix güncelleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
