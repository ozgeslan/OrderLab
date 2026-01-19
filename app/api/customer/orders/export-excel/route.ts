import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

// GET /api/customer/orders/export-excel - Tüm siparişleri Excel olarak indir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const orders = await prisma.order.findMany({
      where: {
        userId: session.user.id,
        seasonId: session.seasonId,
      },
      include: {
        season: true,
        customer: true,
        items: {
          include: {
            product: true,
            location: {
              select: {
                locationCode: true,
                locationName: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    // Excel verisini oluştur
    const excelData: any[] = []

    for (const order of orders) {
      // Sipariş başlık
      excelData.push({
        "Sipariş No": order.id,
        "Sezon": order.season.name,
        "Lokasyon": order.customer.locationName || order.customer.locationCode || "",
        "Tarih": new Date(order.createdAt).toLocaleDateString("tr-TR"),
        "Durum": order.status,
        "Toplam Adet": order.totalQuantity,
        "Toplam Tutar": `€${parseFloat(order.totalAmount.toString()).toFixed(2)}`,
      })

      // Sipariş öğeleri
      for (const item of order.items) {
        excelData.push({
          "Sipariş No": "",
          "Sezon": "",
          "Lokasyon": item.location?.locationName || item.location?.locationCode || "",
          "Tarih": "",
          "Durum": "",
          "Toplam Adet": "",
          "Toplam Tutar": "",
          "Ürün Kodu": item.product.code,
          "Ürün Adı": item.product.name,
          "Miktar": item.quantity,
        })
      }

      excelData.push({}) // Boş satır
    }

    // Excel oluştur
    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Siparişler")

    // Excel buffer'a çevir
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    const now = new Date().toISOString().slice(0, 10)
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="siparisler_${now}.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Excel export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
