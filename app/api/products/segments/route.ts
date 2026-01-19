import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    let seasonId = searchParams.get("seasonId")
    const search = searchParams.get("search") || ""

    if (!seasonId) {
      // Geçici olarak ilk aktif sezonu al
      const firstSeason = await prisma.season.findFirst({
        where: { status: "Aktif" },
        orderBy: { createdAt: "desc" },
      })
      if (!firstSeason) {
        return NextResponse.json({ error: "Aktif sezon bulunamadı" }, { status: 400 })
      }
      seasonId = firstSeason.id
      console.log("Ürün Segment API - Sezon ID:", seasonId, "Sezon Adı:", firstSeason.name)
    } else {
      console.log("Ürün Segment API - Query'den gelen Sezon ID:", seasonId)
    }

    // Ürünleri segmentleriyle birlikte getir
    let products: any[] = []

    try {
      // Prisma ile ürünleri ve segmentlerini getir
      const productsData = await prisma.product.findMany({
        where: {
          OR: search
            ? [
                { code: { contains: search } },
                { name: { contains: search } },
                { productGroup: { contains: search } },
                { gender: { contains: search } },
              ]
            : undefined,
        },
        include: {
          productSegments: {
            where: seasonId ? { seasonId } : undefined,
            include: {
              segment: true,
            },
          },
        },
        orderBy: {
          code: "asc",
        },
      })

      products = productsData
    } catch (error: any) {
      console.warn("Prisma productSegments ilişkisi bulunamadı, raw SQL kullanılıyor:", error.message)

      // Raw SQL ile ürünleri getir (PostgreSQL formatı)
      const searchPattern = search ? `%${search}%` : null
      const searchClause = searchPattern
        ? `AND (p.code LIKE $1 OR p.name LIKE $1 OR p."productGroup" LIKE $1 OR p.gender LIKE $1)`
        : ""
      const productsSql = searchPattern
        ? `SELECT p.* FROM products p WHERE 1=1 ${searchClause} ORDER BY p.code ASC`
        : `SELECT p.* FROM products p WHERE 1=1 ${searchClause} ORDER BY p.code ASC`
      products = searchPattern
        ? (await prisma.$queryRawUnsafe(productsSql, searchPattern)) as any[]
        : (await prisma.$queryRawUnsafe(productsSql)) as any[]

      // Her ürün için segmentleri getir
      for (const product of products) {
        try {
          const segmentsSql = seasonId
            ? `
              SELECT s.* FROM segments s
              INNER JOIN product_segments ps ON s.id = ps."segmentId"
              WHERE ps."productId" = $1 AND ps."seasonId" = $2
            `
            : `
              SELECT s.* FROM segments s
              INNER JOIN product_segments ps ON s.id = ps."segmentId"
              WHERE ps."productId" = $1
            `
          const productSegments = seasonId
            ? ((await prisma.$queryRawUnsafe(segmentsSql, product.id, seasonId)) as any[])
            : ((await prisma.$queryRawUnsafe(segmentsSql, product.id)) as any[])
          product.productSegments = productSegments.map((s) => ({
            segment: s,
            segmentId: s.id,
          }))
        } catch (err) {
          product.productSegments = []
        }
      }
    }

    // Segmentleri string olarak formatla
    const formattedProducts = products.map((product) => {
      const segmentNames = product.productSegments?.map((ps: any) => ps.segment?.name || ps.segment) || []
      const segmentIds = product.productSegments?.map((ps: any) => ps.segmentId || ps.segment?.id) || []
      
      // Debug: Segment bilgilerini logla
      if (segmentNames.length > 0) {
        console.log(`Product ${product.code}: ${segmentNames.length} segment bulundu -`, segmentNames)
      } else {
        console.log(`Product ${product.code}: Segment bulunamadı (productSegments:`, product.productSegments?.length || 0, ")")
      }
      
      return {
        id: product.id,
        code: product.code,
        name: product.name,
        productGroup: product.productGroup || "-",
        gender: product.gender || "-",
        imageUrl: product.imageUrl || null,
        segments: segmentNames.join(", ") || "-",
        segmentIds: segmentIds,
      }
    })

    return NextResponse.json({
      products: formattedProducts,
      total: formattedProducts.length,
    })
  } catch (error: any) {
    console.error("Ürün segment listesi hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { productId, segmentIds, seasonId } = body

    if (!productId || !Array.isArray(segmentIds) || !seasonId) {
      return NextResponse.json({ error: "productId, segmentIds ve seasonId gerekli" }, { status: 400 })
    }

    try {
      // Prisma modelini kullanmayı dene
      // Mevcut segmentleri sil (bu sezon için)
      await prisma.productSegment.deleteMany({
        where: {
          productId,
          seasonId,
        },
      })

      // Yeni segmentleri ekle
      if (segmentIds.length > 0) {
        await prisma.productSegment.createMany({
          data: segmentIds.map((segmentId: string) => ({
            productId,
            segmentId,
            seasonId,
          })),
          skipDuplicates: true,
        })
      }
    } catch (error: any) {
      // Eğer ProductSegment modeli yoksa raw SQL kullan
      console.warn("Prisma ProductSegment modeli bulunamadı, raw SQL kullanılıyor:", error.message)

      // Mevcut segmentleri kaldır
      await prisma.$executeRawUnsafe(`DELETE FROM product_segments WHERE productId = ? AND seasonId = ?`, productId, seasonId)

      // Yeni segmentleri ekle
      if (segmentIds.length > 0) {
        for (const segmentId of segmentIds) {
          const id = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`
          await prisma.$executeRawUnsafe(
            `INSERT INTO product_segments (id, productId, segmentId, seasonId, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
            id,
            productId,
            segmentId,
            seasonId,
            new Date().toISOString(),
            new Date().toISOString()
          )
        }
      }
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Segment güncelleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
