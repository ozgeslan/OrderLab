import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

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

    // Tarih filtresi
    const where: any = {}
    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) {
        where.createdAt.gte = new Date(startDate)
      }
      if (endDate) {
        const end = new Date(endDate)
        end.setHours(23, 59, 59, 999)
        where.createdAt.lte = end
      }
    }

    // Kullanıcı filtresi
    if (userId && userId !== "all") {
      where.userId = userId
    }

    // Tüm log kayıtlarını getir
    const logs = await prisma.log.findMany({
      where,
      orderBy: { createdAt: "desc" },
    })

    // Excel formatına dönüştür
    const data = logs.map((log) => ({
      "Tarih": new Date(log.createdAt).toLocaleString("tr-TR"),
      "Kullanıcı Adı": log.userName || "-",
      "Kullanıcı Email": log.userEmail || "-",
      "Aksiyon": log.action,
      "Entity": log.entity || "-",
      "Entity ID": log.entityId || "-",
      "Açıklama": log.description || "-",
      "IP Adresi": log.ipAddress || "-",
      "Method": log.method || "-",
      "Path": log.path || "-",
      "Status Code": log.statusCode || "-",
    }))

    // Excel dosyası oluştur
    const ws = XLSX.utils.json_to_sheet(data)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Loglar")
    
    // Buffer'a yaz
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="log-raporu-${new Date().toISOString().split("T")[0]}.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Log export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
