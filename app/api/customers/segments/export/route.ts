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

    // Tüm carileri segmentleriyle birlikte getir
    let customers: any[] = []
    try {
      customers = await prisma.customer.findMany({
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
      })
    } catch (error: any) {
      // Raw SQL fallback
      console.warn("Prisma customerSegments ilişkisi bulunamadı, raw SQL kullanılıyor:", error.message)
      customers = await prisma.$queryRawUnsafe(`SELECT * FROM customers ORDER BY mainCustomerCode ASC, locationCode ASC`) as any[]
      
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

    // Excel formatına dönüştür
    const excelData = customers.map((customer) => ({
      "Ana Cari Kodu": customer.mainCustomerCode,
      "Ana Cari Adı": customer.mainCustomerName,
      "Lokasyon Kodu": customer.locationCode || "",
      "Lokasyon (Alt Bayi)": customer.locationName || "Ana Cari",
      "Müşteri Kategori": customer.customerCategory || "",
      "Segment": customer.customerSegments.map((cs) => cs.segment.name).join(", ") || "",
    }))

    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Cari Segment Listesi")

    // Excel dosyasını buffer olarak oluştur
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="cari-segment-listesi-${new Date().toISOString().split("T")[0]}.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Export hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
