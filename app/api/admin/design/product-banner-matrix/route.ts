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

    // Aktif HomePageProductGroup'ları getir (Grup İsimlendirme ekranındaki gruplar)
    const groups = await prisma.homePageProductGroup.findMany({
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

    // BannerProduct ilişkilerini getir (hem homepageProductGroupId hem de banner ismi ile eşleştirme)
    // Önce banner'ları getir (grup ismi ile eşleştirme için)
    const activeBanners = await prisma.banner.findMany({
      where: { isActive: true },
    })
    
    // Banner ismi -> Group ID mapping
    const bannerNameToGroupId = new Map<string, string>()
    groups.forEach((group) => {
      const matchingBanner = activeBanners.find((b) => b.name === group.name)
      if (matchingBanner) {
        bannerNameToGroupId.set(matchingBanner.id, group.id)
      }
    })
    
    // BannerProduct ilişkilerini getir
    let bannerProducts: any[] = []
    
    try {
      const bannerProductConditions: any[] = []
      
      // Eğer gruplar varsa, homepageProductGroupId ile filtrele
      if (groups.length > 0) {
        const groupIds = groups.map(g => g.id).filter(Boolean)
        if (groupIds.length > 0) {
          bannerProductConditions.push({
            homepageProductGroupId: { in: groupIds },
          })
        }
      }
      
      // Eğer banner ID'leri varsa, bannerId ile filtrele
      const bannerIds = Array.from(bannerNameToGroupId.keys()).filter(Boolean)
      if (bannerIds.length > 0) {
        bannerProductConditions.push({
          bannerId: { in: bannerIds },
        })
      }
      
      // Eğer hiçbir koşul yoksa, tüm bannerProduct'ları getir (sadece ilk 1000)
      if (bannerProductConditions.length > 0) {
        bannerProducts = await prisma.bannerProduct.findMany({
          where: {
            OR: bannerProductConditions,
          },
          select: {
            homepageProductGroupId: true,
            bannerId: true,
            productId: true,
          },
          take: 10000, // Limit ekle
        })
      }
    } catch (bannerProductError: any) {
      console.error("BannerProduct query hatası:", bannerProductError)
      // Hata durumunda boş array kullan
      bannerProducts = []
    }

    // Group ID -> Product ID Set mapping oluştur
    const groupProductMap = new Map<string, Set<string>>()
    groups.forEach((group) => {
      groupProductMap.set(group.id, new Set())
    })
    bannerProducts.forEach((bp) => {
      let groupId: string | null = null
      
      // Önce homepageProductGroupId'den kontrol et
      if (bp.homepageProductGroupId) {
        groupId = bp.homepageProductGroupId
      } else if (bp.bannerId) {
        // Banner ID'den grup ID'sini bul
        groupId = bannerNameToGroupId.get(bp.bannerId) || null
      }
      
      if (groupId) {
        const productSet = groupProductMap.get(groupId)
        if (productSet) {
          productSet.add(bp.productId)
        }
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

      // Her grup için 1/0 değeri (banner key'i olarak group.id kullanıyoruz)
      groups.forEach((group) => {
        const productSet = groupProductMap.get(group.id)
        row.banners[group.id] = productSet?.has(product.id) || false
      })

      return row
    })

    // Banner formatında döndür (uyumluluk için)
    const bannerList = groups.map((group) => ({
      id: group.id,
      name: group.name,
    }))

    return NextResponse.json({
      banners: bannerList,
      products: matrix,
    })
  } catch (error: any) {
    console.error("Product-Banner matrix hatası:", error)
    console.error("Error details:", {
      message: error.message,
      stack: error.stack,
      name: error.name,
    })
    return NextResponse.json(
      { 
        error: "Internal server error",
        details: process.env.NODE_ENV === "development" ? error.message : undefined,
      },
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

    // HomePageProductGroup'ları getir
    const groups = await prisma.homePageProductGroup.findMany({
      where: { isActive: true },
    })

    // Banner'ları getir (BannerProduct için gerekli)
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
    })

    // Group ID -> Banner ID mapping (grup ismi ile eşleştir)
    const groupIdToBannerId = new Map<string, string>()
    groups.forEach((group) => {
      const matchingBanner = banners.find((b) => b.name === group.name)
      if (matchingBanner) {
        groupIdToBannerId.set(group.id, matchingBanner.id)
      }
    })

    // Her güncelleme için işlem yap
    for (const update of updates) {
      const { productId, bannerId, value } = update
      // bannerId aslında groupId olarak kullanılıyor
      const groupId = bannerId
      const homepageProductGroupId = groupId
      
      // Banner ID'yi bul (eğer varsa)
      let actualBannerId: string | null = null
      const group = groups.find((g) => g.id === groupId)
      if (group) {
        const matchingBanner = banners.find((b) => b.name === group.name)
        if (matchingBanner) {
          actualBannerId = matchingBanner.id
        } else {
          // Banner bulunamazsa logla ama devam et
          console.warn(`Banner bulunamadı grup için: ${group.name} (groupId: ${groupId})`)
        }
      } else {
        console.warn(`Grup bulunamadı: ${groupId}`)
      }

      if (value) {
        // Gruba ürün ekle
        if (actualBannerId) {
          try {
            await prisma.bannerProduct.upsert({
              where: {
                bannerId_productId: {
                  bannerId: actualBannerId,
                  productId,
                },
              },
              create: {
                bannerId: actualBannerId,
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
              console.error("BannerProduct upsert hatası:", error)
              throw error
            }
          }
        } else {
          // Banner bulunamazsa homepageProductGroupId ile kayıt oluştur
          // Önce mevcut bir banner bul veya ilk aktif banner'ı kullan
          const firstActiveBanner = banners.find(b => b.isActive)
          if (firstActiveBanner) {
            try {
              await prisma.bannerProduct.upsert({
                where: {
                  bannerId_productId: {
                    bannerId: firstActiveBanner.id,
                    productId,
                  },
                },
                create: {
                  bannerId: firstActiveBanner.id,
                  productId,
                  homepageProductGroupId,
                },
                update: {
                  homepageProductGroupId,
                },
              })
            } catch (error: any) {
              if (error.code !== "P2002") {
                console.error("BannerProduct upsert hatası (fallback banner):", error)
                throw error
              }
            }
          } else {
            console.error(`Banner bulunamadı ve aktif banner da yok. Grup: ${groupId}, Product: ${productId}`)
          }
        }
      } else {
        // Gruptan ürünü çıkar
        if (actualBannerId) {
          await prisma.bannerProduct.deleteMany({
            where: {
              bannerId: actualBannerId,
              productId,
            },
          })
        } else {
          // Banner bulunamazsa homepageProductGroupId ile sil
          await prisma.bannerProduct.deleteMany({
            where: {
              homepageProductGroupId: groupId,
              productId,
            },
          })
        }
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
