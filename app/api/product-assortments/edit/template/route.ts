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
    let seasonId = searchParams.get("seasonId") || session.seasonId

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
    }

    // Mevcut ürün-asorti dağılımlarını getir
    const productAssortments = await prisma.productAssortment.findMany({
      where: { seasonId },
      include: {
        product: true,
        assortment: true,
      },
      orderBy: {
        product: {
          code: "asc",
        },
      },
    })

    // Excel verisi oluştur
    const data = [["Ürün Kodu", "Asorti Kodu"]]

    productAssortments.forEach((pa) => {
      data.push([pa.product.code, pa.assortment.code])
    })

    // Excel workbook oluştur
    const worksheet = XLSX.utils.aoa_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ürün-Asorti Düzenleme")

    // Excel dosyasını buffer'a çevir
    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="urun-asorti-duzenleme-sablonu.xlsx"',
      },
    })
  } catch (error: any) {
    console.error("Şablon oluşturma hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
