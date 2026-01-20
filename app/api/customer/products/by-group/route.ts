import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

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

    // Kullanıcının yetki bilgilerini al (productGroups ve genders)
    let userProductGroups: string[] | null = null
    let userGenders: string[] | null = null

    if (session.user.role === "customer") {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { productGroups: true, genders: true },
      })

      if (user?.productGroups) {
        try {
          userProductGroups = JSON.parse(user.productGroups)
        } catch (e) {
          console.error("ProductGroups parse hatası:", e)
        }
      }

      if (user?.genders) {
        try {
          userGenders = JSON.parse(user.genders)
        } catch (e) {
          console.error("Genders parse hatası:", e)
        }
      }
    }

    const { searchParams } = new URL(request.url)
    const sort = searchParams.get("sort") || "asc" // "asc" veya "desc"
    const pageSize = parseInt(searchParams.get("pageSize") || "20")

    // Filtre parametrelerini parse et
    const filters: {
      productGroup?: string[]
      gender?: string[]
      division?: string[]
      sub1?: string[]
      sub2?: string[]
      collectionName?: string[]
      productName?: string[]
      color?: string[]
    } = {}

    const productGroupParam = searchParams.get("productGroup")
    if (productGroupParam) {
      filters.productGroup = productGroupParam.split(",").filter(Boolean)
    }

    const genderParam = searchParams.get("gender")
    if (genderParam) {
      filters.gender = genderParam.split(",").filter(Boolean)
    }

    const divisionParam = searchParams.get("division")
    if (divisionParam) {
      filters.division = divisionParam.split(",").filter(Boolean)
    }

    const sub1Param = searchParams.get("sub1")
    if (sub1Param) {
      filters.sub1 = sub1Param.split(",").filter(Boolean)
    }

    const sub2Param = searchParams.get("sub2")
    if (sub2Param) {
      filters.sub2 = sub2Param.split(",").filter(Boolean)
    }

    const collectionNameParam = searchParams.get("collectionName")
    if (collectionNameParam) {
      filters.collectionName = collectionNameParam.split(",").filter(Boolean)
    }

    const productNameParam = searchParams.get("productName")
    if (productNameParam) {
      filters.productName = productNameParam.split(",").filter(Boolean)
    }

    const colorParam = searchParams.get("color")
    if (colorParam) {
      filters.color = colorParam.split(",").filter(Boolean)
    }

    // 1. Aktif grupları getir (order'a göre sıralı)
    const groups = await prisma.homePageProductGroup.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
    })

    // 2. Her grup için ürünleri getir
    const groupsWithProducts = await Promise.all(
      groups.map(async (group) => {
        // BannerProduct ilişkisi üzerinden ürünleri getir
        // Önce homepageProductGroupId ile, yoksa Banner ismi ile eşleştir
        // Önce Banner ismi ile eşleşen Banner'ları bul
        const matchingBanners = await prisma.banner.findMany({
          where: {
            name: group.name,
            isActive: true,
          },
          select: { id: true },
        })
        const matchingBannerIds = matchingBanners.map((b) => b.id)

        const bannerProducts = await prisma.bannerProduct.findMany({
          where: {
            OR: [
              { homepageProductGroupId: group.id },
              ...(matchingBannerIds.length > 0
                ? [{ bannerId: { in: matchingBannerIds } }]
                : []),
            ],
            product: {
              status: "Aktif",
              seasonId: session.seasonId, // Sezon filtresi
            },
          },
          include: {
            product: {
              include: {
                productPrices: {
                  where: {
                    seasonId: session.seasonId,
                  },
                },
                productSegments: {
                  where: {
                    seasonId: session.seasonId,
                  },
                  include: {
                    segment: true,
                  },
                },
              },
            },
          },
          orderBy: { order: "asc" },
        })

        // Customer kullanıcıları için segment kontrolü
        // Duplicate ürünleri filtrele (aynı ürün birden fazla BannerProduct'ta olabilir)
        const uniqueProducts = new Map<string, typeof bannerProducts[0]["product"]>()
        bannerProducts.forEach((bp) => {
          if (!uniqueProducts.has(bp.product.id)) {
            uniqueProducts.set(bp.product.id, bp.product)
          }
        })
        let filteredProducts = Array.from(uniqueProducts.values())

        if (session.user.role === "customer") {
          // Kullanıcının authorization=true olan carilerini getir
          const userCustomers = await prisma.userCustomer.findMany({
            where: {
              userId: session.user.id,
              authorization: true,
            },
            include: {
              customer: {
                include: {
                  customerSegments: {
                    include: {
                      segment: true,
                    },
                  },
                },
              },
            },
          })

          // Kullanıcının yetkili olduğu segment ID'lerini topla
          const authorizedSegmentIds = new Set<string>()
          userCustomers.forEach((uc) => {
            uc.customer.customerSegments.forEach((cs) => {
              authorizedSegmentIds.add(cs.segmentId)
            })
          })

          // Debug: Segment bilgilerini logla
          console.log(`[by-group] User ID: ${session.user.id}, Season ID: ${session.seasonId}`)
          console.log(`[by-group] Authorized Segment IDs:`, Array.from(authorizedSegmentIds))
          console.log(`[by-group] User Customers Count: ${userCustomers.length}`)
          userCustomers.forEach((uc) => {
            console.log(`[by-group] Customer: ${uc.customer.mainCustomerCode} - ${uc.customer.mainCustomerName}, Segments:`, uc.customer.customerSegments.map((cs) => `${cs.segment.name} (${cs.segmentId})`))
          })

          // Ürünleri segment kontrolü ile filtrele
          if (authorizedSegmentIds.size > 0) {
            const beforeFilterCount = filteredProducts.length
            let productIndex = 0
            filteredProducts = filteredProducts.filter((product) => {
              // Ürünün segment ID'leri (productSegments zaten seasonId ile filtrelenmiş)
              const productSegmentIds = product.productSegments.map((ps) => ps.segmentId)

              // Eğer ürünün segment'i yoksa, ürünü göster (segment kontrolü yok)
              if (productSegmentIds.length === 0) {
                if (productIndex < 5) {
                  console.log(`[by-group] Product: ${product.code}, No segments - showing`)
                }
                productIndex++
                return true
              }

              // En az bir segment eşleşiyorsa ürünü göster
              const hasMatch = productSegmentIds.some((segmentId) => authorizedSegmentIds.has(segmentId))
              
              // Debug: İlk birkaç ürün için log
              if (productIndex < 5) {
                console.log(`[by-group] Product: ${product.code}, Segment IDs:`, productSegmentIds, `Has Match: ${hasMatch}`)
              }
              productIndex++
              
              return hasMatch
            })
            console.log(`[by-group] Filtered products: ${beforeFilterCount} -> ${filteredProducts.length}`)
          } else {
            // Kullanıcının hiç segment'i yoksa, hiçbir ürünü gösterme
            console.log(`[by-group] No authorized segments, filtering all products`)
            filteredProducts = []
          }
        }

        // Product Group ve Gender yetki kontrolü (customer rolü için)
        if (session.user.role === "customer") {
          // Product Group yetkisi kontrolü
          if (userProductGroups && userProductGroups.length > 0) {
            filteredProducts = filteredProducts.filter((product) => {
              // Eğer ürünün productGroup'u yoksa veya yetkili değilse filtrele
              if (!product.productGroup) return false
              return userProductGroups.includes(product.productGroup)
            })
          }

          // Gender yetkisi kontrolü
          if (userGenders && userGenders.length > 0) {
            filteredProducts = filteredProducts.filter((product) => {
              // Eğer ürünün gender'ı yoksa veya yetkili değilse filtrele
              if (!product.gender) return false
              return userGenders.includes(product.gender)
            })
          }
        }

        // Filtreleri uygula
        let finalFilteredProducts = filteredProducts

        // ProductGroup filtresi
        if (filters.productGroup && filters.productGroup.length > 0) {
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.productGroup && filters.productGroup!.includes(product.productGroup)
          )
        }

        // Gender filtresi
        if (filters.gender && filters.gender.length > 0) {
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.gender && filters.gender!.includes(product.gender)
          )
        }

        // Division filtresi
        if (filters.division && filters.division.length > 0) {
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.division && filters.division!.includes(product.division)
          )
        }

        // Sub1 filtresi
        if (filters.sub1 && filters.sub1.length > 0) {
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.sub1 && filters.sub1!.includes(product.sub1)
          )
        }

        // Sub2 filtresi
        if (filters.sub2 && filters.sub2.length > 0) {
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.sub2 && filters.sub2!.includes(product.sub2)
          )
        }

        // CollectionName filtresi
        if (filters.collectionName && filters.collectionName.length > 0) {
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.collectionName && filters.collectionName!.includes(product.collectionName)
          )
        }

        // ProductName filtresi (contains, case-insensitive)
        if (filters.productName && filters.productName.length > 0) {
          const productNameSearch = filters.productName[0].toLowerCase()
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.name.toLowerCase().includes(productNameSearch)
          )
        }

        // Color filtresi
        if (filters.color && filters.color.length > 0) {
          finalFilteredProducts = finalFilteredProducts.filter((product) =>
            product.colorDescription && filters.color!.includes(product.colorDescription)
          )
        }

        // Fiyat bilgilerini ekle ve sırala
        const productsWithPrices = finalFilteredProducts.map((product) => {
          const psfTry = product.productPrices.find((pp) => pp.currency === "PSF TRY")
          const psfCurrency = product.productPrices.find(
            (pp) => pp.currency === "Dolar" || pp.currency === "Euro" || pp.currency === "Sterlin"
          )

          const sortPrice = psfTry
            ? parseFloat(psfTry.price.toString())
            : psfCurrency
              ? parseFloat(psfCurrency.price.toString())
              : 0

          // Özellikler
          const carbonPlate = product.carbonPlate
          const waterproofing = product.waterproofing
          const pace = product.pace
          const distance = product.distance
          const surface = product.surface
          const runner = product.runner

          return {
            id: product.id,
            code: product.code,
            name: product.name,
            brand: product.brand,
            styleCode: product.styleCode,
            colorCode: product.colorCode,
            colorDescription: product.colorDescription,
            modelName: product.modelName,
            collectionName: product.collectionName,
            productGroup: product.productGroup,
            gender: product.gender,
            division: product.division,
            subCategory: product.subCategory,
            sub1: product.sub1,
            sub2: product.sub2,
            marketingLevel: product.marketingLevel,
            status: product.status,
            imageUrl: product.imageUrl,
            // Özellikler
            carbonPlate,
            waterproofing,
            pace,
            distance,
            surface,
            runner,
            // Fiyatlar
            psfTry: psfTry ? parseFloat(psfTry.price.toString()) : null,
            psfCurrency: psfCurrency
              ? {
                  price: parseFloat(psfCurrency.price.toString()),
                  currency: psfCurrency.currency,
                }
              : null,
            sortPrice,
            // Segmentler
            segments: product.productSegments.map((ps) => ps.segment.name),
            // Önerilen Asorti
            recommendedAssortment: product.recommendedAssortment,
          }
        })

        // Sıralama
        productsWithPrices.sort((a, b) => {
          if (sort === "asc") {
            return a.sortPrice - b.sortPrice
          } else {
            return b.sortPrice - a.sortPrice
          }
        })

        // Toplam sayfa sayısı
        const total = productsWithPrices.length
        const totalPages = Math.ceil(total / pageSize)

        return {
          group: {
            id: group.id,
            name: group.name,
            description: group.description,
            order: group.order,
          },
          total,
          totalPages,
          products: productsWithPrices, // Tüm ürünler (sayfalama frontend'de yapılacak)
        }
      })
    )

    // 3. Response formatla
    return NextResponse.json({
      groups: groupsWithProducts,
    })
  } catch (error: any) {
    console.error("Grup bazlı ürün listeleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
