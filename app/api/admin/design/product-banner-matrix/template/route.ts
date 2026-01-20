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

    // Aktif HomePageProductGroup'ları getir (Grup İsimlendirme ekranındaki gruplar)
    const groups = await prisma.homePageProductGroup.findMany({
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

    // Excel başlıklarını hazırla: "Ürün Kodu" ve "Grup 1", "Grup 2", "Grup 3"
    const headers = ["Ürün Kodu", ...groups.map((group, index) => `Grup ${index + 1}`)]

    // Excel verisi hazırla
    const excelData: any[] = []

    // Başlık satırını ekle
    excelData.push(headers)

    // Örnek satırlar (opsiyonel)
    sampleProducts.forEach((product) => {
      const row: any[] = [product.code]
      // Grupları sırayla "Grup 1", "Grup 2", "Grup 3" olarak adlandır
      groups.forEach((group, index) => {
        row.push(index === 0 ? 1 : 0) // İlk gruba örnek olarak 1, diğerlerine 0
      })
      excelData.push(row)
    })

    // Excel workbook oluştur
    const worksheet = XLSX.utils.aoa_to_sheet(excelData)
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
