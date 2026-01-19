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

    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search") || ""
    const sort = searchParams.get("sort") || "asc" // "asc" veya "desc"
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "20")
    const filtersParam = searchParams.get("filters")
    let filters: Record<string, string[]> = {}
    
    if (filtersParam) {
      try {
        filters = JSON.parse(filtersParam)
      } catch (e) {
        // JSON parse hatası, boş bırak
      }
    }

    // Admin kullanıcıları için segment kontrolü yapma - tüm ürünleri göster
    if (session.user.role === "admin") {
      // 4. Ürünleri getir ve filtrele (segment kontrolü yok)
      let whereClause: any = {
        status: "Aktif",
        seasonId: session.seasonId, // Sezon filtresi
      }

      // Arama filtresi
      if (search) {
        whereClause.OR = [
          { code: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
          { collectionName: { contains: search, mode: "insensitive" } },
        ]
      }

      // Filtreler
      if (filters.productGroup && filters.productGroup.length > 0) {
        whereClause.productGroup = { in: filters.productGroup }
      }
      if (filters.gender && filters.gender.length > 0) {
        whereClause.gender = { in: filters.gender }
      }
      if (filters.division && filters.division.length > 0) {
        whereClause.division = { in: filters.division }
      }
      if (filters.sub1 && filters.sub1.length > 0) {
        whereClause.sub1 = { in: filters.sub1 }
      }
      if (filters.sub2 && filters.sub2.length > 0) {
        whereClause.sub2 = { in: filters.sub2 }
      }
      if (filters.collectionName && filters.collectionName.length > 0) {
        whereClause.collectionName = { in: filters.collectionName }
      }
      if (filters.productName && filters.productName.length > 0) {
        whereClause.name = { contains: filters.productName[0], mode: "insensitive" }
      }
      if (filters.color && filters.color.length > 0) {
        whereClause.colorDescription = { in: filters.color }
      }

      // 5. Ürünleri getir
      const products = await prisma.product.findMany({
        where: whereClause,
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
      })

      // 6. Fiyat bilgilerini ekle ve sırala
      const productsWithPrices = products.map((product) => {
        const psfTry = product.productPrices.find((pp) => pp.currency === "PSF TRY")
        const psfCurrency = product.productPrices.find(
          (pp) => pp.currency === "Dolar" || pp.currency === "Euro" || pp.currency === "Sterlin"
        )
        
        // Sıralama için fiyat (PSF TRY varsa onu kullan, yoksa PSF Döviz)
        const sortPrice = psfTry ? Number(psfTry.price) : psfCurrency ? Number(psfCurrency.price) : 0

        return {
          ...product,
          sortPrice,
          psfTry: psfTry ? Number(psfTry.price) : null,
          psfCurrency: psfCurrency ? { price: Number(psfCurrency.price), currency: psfCurrency.currency } : null,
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

      // 7. Sayfalama
      const total = productsWithPrices.length
      const totalPages = Math.ceil(total / pageSize)
      const startIndex = (page - 1) * pageSize
      const endIndex = startIndex + pageSize
      const paginatedProducts = productsWithPrices.slice(startIndex, endIndex)

      // 8. Response formatla
      const formattedProducts = paginatedProducts.map((product) => ({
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
        carbonPlate: product.carbonPlate,
        waterproofing: product.waterproofing,
        pace: product.pace,
        distance: product.distance,
        surface: product.surface,
        runner: product.runner,
        // Fiyatlar
        psfTry: product.psfTry,
        psfCurrency: product.psfCurrency,
        // Segmentler
        segments: product.productSegments.map((ps) => ps.segment.name),
        // Önerilen Asorti
        recommendedAssortment: product.recommendedAssortment,
      }))

      return NextResponse.json({
        products: formattedProducts,
        total,
        page,
        pageSize,
        totalPages,
      })
    }

    // Customer kullanıcıları için mevcut segment kontrolü
    // 1. Kullanıcının authorization=true olan carilerini getir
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

    if (userCustomers.length === 0) {
      return NextResponse.json({
        products: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
      })
    }

    // 2. Bu carilerin segment ID'lerini topla
    const segmentIds = new Set<string>()
    userCustomers.forEach((uc) => {
      uc.customer.customerSegments.forEach((cs) => {
        segmentIds.add(cs.segmentId)
      })
    })

    if (segmentIds.size === 0) {
      return NextResponse.json({
        products: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
      })
    }

    // 3. Bu segmentlere uygun ürünleri getir (ProductSegment - seasonId ile)
    const productSegments = await prisma.productSegment.findMany({
      where: {
        segmentId: { in: Array.from(segmentIds) },
        seasonId: session.seasonId,
      },
      include: {
        product: true,
      },
    })

    const productIds = new Set<string>()
    productSegments.forEach((ps) => {
      productIds.add(ps.productId)
    })

    if (productIds.size === 0) {
      return NextResponse.json({
        products: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
      })
    }

    // 4. Ürünleri getir ve filtrele
    let whereClause: any = {
      id: { in: Array.from(productIds) },
      status: "Aktif",
      seasonId: session.seasonId, // Sezon filtresi
    }

    // Arama filtresi
    if (search) {
      whereClause.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
        { collectionName: { contains: search, mode: "insensitive" } },
      ]
    }

    // Filtreler
    if (filters.productGroup && filters.productGroup.length > 0) {
      whereClause.productGroup = { in: filters.productGroup }
    }
    if (filters.gender && filters.gender.length > 0) {
      whereClause.gender = { in: filters.gender }
    }
    if (filters.division && filters.division.length > 0) {
      whereClause.division = { in: filters.division }
    }
    if (filters.sub1 && filters.sub1.length > 0) {
      whereClause.sub1 = { in: filters.sub1 }
    }
    if (filters.sub2 && filters.sub2.length > 0) {
      whereClause.sub2 = { in: filters.sub2 }
    }
    if (filters.collectionName && filters.collectionName.length > 0) {
      whereClause.collectionName = { in: filters.collectionName }
    }
    if (filters.productName && filters.productName.length > 0) {
      whereClause.name = { contains: filters.productName[0], mode: "insensitive" }
    }
    if (filters.color && filters.color.length > 0) {
      whereClause.colorDescription = { in: filters.color }
    }

    // 5. Ürünleri getir
    const products = await prisma.product.findMany({
      where: whereClause,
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
    })

    // 6. Fiyat bilgilerini ekle ve sırala
    const productsWithPrices = products.map((product) => {
      const psfTry = product.productPrices.find((pp) => pp.currency === "PSF TRY")
      const psfCurrency = product.productPrices.find(
        (pp) => pp.currency === "Dolar" || pp.currency === "Euro" || pp.currency === "Sterlin"
      )
      
      // Sıralama için fiyat (PSF TRY varsa onu kullan, yoksa PSF Döviz)
      const sortPrice = psfTry ? Number(psfTry.price) : psfCurrency ? Number(psfCurrency.price) : 0

      return {
        ...product,
        sortPrice,
        psfTry: psfTry ? Number(psfTry.price) : null,
        psfCurrency: psfCurrency ? { price: Number(psfCurrency.price), currency: psfCurrency.currency } : null,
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

    // 7. Sayfalama
    const total = productsWithPrices.length
    const totalPages = Math.ceil(total / pageSize)
    const startIndex = (page - 1) * pageSize
    const endIndex = startIndex + pageSize
    const paginatedProducts = productsWithPrices.slice(startIndex, endIndex)

    // 8. Response formatla
    const formattedProducts = paginatedProducts.map((product) => ({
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
      carbonPlate: product.carbonPlate,
      waterproofing: product.waterproofing,
      pace: product.pace,
      distance: product.distance,
      surface: product.surface,
      runner: product.runner,
      // Fiyatlar
      psfTry: product.psfTry,
      psfCurrency: product.psfCurrency,
      // Segmentler
      segments: product.productSegments.map((ps) => ps.segment.name),
      // Önerilen Asorti
      recommendedAssortment: product.recommendedAssortment,
    }))

    return NextResponse.json({
      products: formattedProducts,
      total,
      page,
      pageSize,
      totalPages,
    })
  } catch (error: any) {
    console.error("Ürün listeleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
