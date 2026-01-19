import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

// GET: Excel şablonu indir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Aktif banner'ları getir
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
    })

    // Örnek ürünleri getir (opsiyonel - şablon için)
    const sampleProducts = await prisma.product.findMany({
      where: { status: "Aktif" },
      select: {
        code: true,
      },
      take: 5,
      orderBy: { code: "asc" },
    })

    // Excel verisi hazırla (başlık satırı olmadan)
    const excelData: any[] = []

    // Örnek satırlar (opsiyonel)
    sampleProducts.forEach((product) => {
      const row: any = { "Ürün Kodu": product.code }
      banners.forEach((banner) => {
        row[banner.name] = 0 // Varsayılan 0
      })
      // İlk banner'a örnek olarak 1 ekle
      if (banners.length > 0) {
        row[banners[0].name] = 1
      }
      excelData.push(row)
    })

    // Excel workbook oluştur (başlık otomatik oluşacak)
    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ürün-Banner")

    // Buffer'a yaz
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="urun-banner-sablon.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Excel şablon oluşturma hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
