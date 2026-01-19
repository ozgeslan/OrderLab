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
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const userId = searchParams.get("userId")
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "50")

    console.log("Log API - Request params:", { startDate, endDate, userId, page, pageSize })

    // Tarih filtresi
    const where: any = {}
    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) {
        const start = new Date(startDate)
        start.setHours(0, 0, 0, 0)
        where.createdAt.gte = start
        console.log("Start date filter:", start.toISOString())
      }
      if (endDate) {
        // Bitiş tarihini gün sonuna kadar dahil et
        const end = new Date(endDate)
        end.setHours(23, 59, 59, 999)
        where.createdAt.lte = end
        console.log("End date filter:", end.toISOString())
      }
    }

    // Kullanıcı filtresi
    if (userId && userId !== "all") {
      where.userId = userId
      console.log("User filter:", userId)
    }

    console.log("Where clause:", JSON.stringify(where, null, 2))

    // Log tablosunun var olup olmadığını kontrol et
    try {
      // Test query ile kontrol et - eğer tablo yoksa hata verir
      await prisma.$queryRaw`SELECT 1 FROM logs LIMIT 1`
    } catch (error: any) {
      const errorMessage = error.message || String(error)
      if (errorMessage.includes('no such table: logs') || errorMessage.includes('does not exist')) {
        console.error("Log tablosu veritabanında bulunamadı!")
        return NextResponse.json(
          { 
            error: "Log tablosu bulunamadı. Lütfen dev server'ı durdurup şu komutu çalıştırın: npx prisma db push",
            details: process.env.NODE_ENV === "development" ? errorMessage : undefined
          },
          { status: 500 }
        )
      }
      // Diğer hatalar için devam et (örneğin boş tablo)
    }

    // Log modelini kullanmayı dene
    let total = 0
    let logs: any[] = []
    
    try {
      // Prisma client Log modelini kullan
      // @ts-ignore - Log modeli Prisma client'ta olmayabilir
      if (prisma.log) {
        // @ts-ignore
        total = await prisma.log.count({ where })
        console.log("Total logs found:", total)

        // @ts-ignore
        logs = await prisma.log.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        })
        console.log("Logs returned:", logs.length)
      } else {
        throw new Error("Log modeli Prisma client'ta bulunamadı")
      }
    } catch (modelError: any) {
      // Eğer Log modeli yoksa, raw SQL kullan
      console.warn("Log modeli bulunamadı, raw SQL kullanılıyor:", modelError.message)
      
      // PostgreSQL için parametreli query oluştur
      const conditions: string[] = []
      const values: any[] = []
      let paramIndex = 1
      
      if (startDate) {
        const start = new Date(startDate)
        start.setHours(0, 0, 0, 0)
        conditions.push(`createdAt >= $${paramIndex}`)
        values.push(start)
        paramIndex++
      }
      if (endDate) {
        const end = new Date(endDate)
        end.setHours(23, 59, 59, 999)
        conditions.push(`createdAt <= $${paramIndex}`)
        values.push(end)
        paramIndex++
      }
      if (userId && userId !== "all") {
        conditions.push(`userId = $${paramIndex}`)
        values.push(userId)
        paramIndex++
      }
      
      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
      
      // Count query - PostgreSQL için
      const countQuery = `SELECT COUNT(*) as count FROM logs ${whereClause}`
      const countResult = await prisma.$queryRawUnsafe(countQuery, ...values) as any[]
      total = Number(countResult[0]?.count || 0)
      console.log("Total logs found (raw SQL):", total)
      
      // Select query - PostgreSQL için
      const selectQuery = `SELECT * FROM logs ${whereClause} ORDER BY createdAt DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
      const selectValues = [...values, pageSize, (page - 1) * pageSize]
      
      logs = await prisma.$queryRawUnsafe(selectQuery, ...selectValues) as any[]
      console.log("Logs returned (raw SQL):", logs.length)
    }

    return NextResponse.json({
      logs,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    })
  } catch (error: any) {
    console.error("Log listesi hatası:", error)
    console.error("Error details:", error.message, error.stack)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
