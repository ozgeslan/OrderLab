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
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "50")
    const search = searchParams.get("search") || ""

    // Filtreleme için where clause
    const where: any = {}
    if (search) {
      where.OR = [
        { mainCustomerCode: { contains: search } },
        { mainCustomerName: { contains: search } },
        { locationCode: { contains: search } },
        { locationName: { contains: search } },
      ]
    }

    // Carileri segmentleriyle birlikte getir
    let customers: any[] = []
    let total = 0

    try {
      // Prisma modelini kullanmayı dene
      const [customersData, totalCount] = await Promise.all([
        prisma.customer.findMany({
          where,
          include: {
            customerSegments: {
              include: {
                segment: true,
              },
            },
          },
          orderBy: [
            { mainCustomerCode: "asc" },
            { locationCode: "asc" },
          ],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.customer.count({ where }),
      ])
      customers = customersData
      total = totalCount
    } catch (error: any) {
      // Eğer customerSegments ilişkisi yoksa raw SQL kullan
      console.warn("Prisma customerSegments ilişkisi bulunamadı, raw SQL kullanılıyor:", error.message)
      
      // Raw SQL ile carileri getir (PostgreSQL formatı)
      const searchPattern = search ? `%${search}%` : null
      const whereClause = searchPattern 
        ? `WHERE (mainCustomerCode LIKE $1 OR mainCustomerName LIKE $1 OR locationCode LIKE $1 OR locationName LIKE $1)`
        : ""
      const customersSql = searchPattern
        ? `SELECT * FROM customers ${whereClause} ORDER BY mainCustomerCode ASC, locationCode ASC LIMIT $2 OFFSET $3`
        : `SELECT * FROM customers ${whereClause} ORDER BY mainCustomerCode ASC, locationCode ASC LIMIT $1 OFFSET $2`
      customers = searchPattern
        ? await prisma.$queryRawUnsafe(customersSql, searchPattern, pageSize, (page - 1) * pageSize) as any[]
        : await prisma.$queryRawUnsafe(customersSql, pageSize, (page - 1) * pageSize) as any[]
      
      const countSql = searchPattern
        ? `SELECT COUNT(*) as count FROM customers ${whereClause}`
        : `SELECT COUNT(*) as count FROM customers`
      const countResult = searchPattern
        ? await prisma.$queryRawUnsafe(countSql, searchPattern) as any[]
        : await prisma.$queryRawUnsafe(countSql) as any[]
      total = Number(countResult[0]?.count || 0)

      // Her cari için segmentleri getir
      for (const customer of customers) {
        try {
          const segmentsSql = `
            SELECT s.* FROM segments s
            INNER JOIN customer_segments cs ON s.id = cs."segmentId"
            WHERE cs."customerId" = $1
          `
          const customerSegments = await prisma.$queryRawUnsafe(segmentsSql, customer.id) as any[]
          customer.customerSegments = customerSegments.map((s) => ({
            segment: s,
            segmentId: s.id,
          }))
        } catch (err) {
          customer.customerSegments = []
        }
      }
    }

    // Segmentleri string olarak formatla
    const formattedCustomers = customers.map((customer) => ({
      id: customer.id,
      mainCustomerCode: customer.mainCustomerCode,
      mainCustomerName: customer.mainCustomerName,
      locationCode: customer.locationCode || "-",
      locationName: customer.locationName || "Ana Cari",
      customerCategory: customer.customerCategory || "-",
      segments: customer.customerSegments.map((cs) => cs.segment.name).join(", ") || "-",
      segmentIds: customer.customerSegments.map((cs) => cs.segmentId),
    }))

    return NextResponse.json({
      customers: formattedCustomers,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    })
  } catch (error: any) {
    console.error("Cari segment listesi hatası:", error)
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
    const { customerId, segmentIds } = body

    if (!customerId || !Array.isArray(segmentIds)) {
      return NextResponse.json({ error: "customerId ve segmentIds gerekli" }, { status: 400 })
    }

    try {
      // Prisma modelini kullanmayı dene
      await prisma.customerSegment.deleteMany({
        where: { customerId },
      })

      if (segmentIds.length > 0) {
        await prisma.customerSegment.createMany({
          data: segmentIds.map((segmentId: string) => ({
            customerId,
            segmentId,
          })),
          skipDuplicates: true,
        })
      }
    } catch (error: any) {
      // Eğer CustomerSegment modeli yoksa raw SQL kullan
      console.warn("Prisma CustomerSegment modeli bulunamadı, raw SQL kullanılıyor:", error.message)
      
      // Mevcut segmentleri kaldır (PostgreSQL formatı)
      await prisma.$executeRawUnsafe(`DELETE FROM customer_segments WHERE "customerId" = $1`, customerId)

      // Yeni segmentleri ekle
      if (segmentIds.length > 0) {
        for (const segmentId of segmentIds) {
          const id = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`
          await prisma.$executeRawUnsafe(
            `INSERT INTO customer_segments (id, "customerId", "segmentId", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5)`,
            id,
            customerId,
            segmentId,
            new Date(),
            new Date()
          )
        }
      }
    }

    // TODO: Sepet ve sipariş temizleme işlemi burada yapılacak

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Segment güncelleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
