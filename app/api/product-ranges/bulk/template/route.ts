import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import * as XLSX from "xlsx"

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Örnek veri ile şablon oluştur (Excel formatı: Ürün Kodu, Aralık Kodu)
    const data = [
      ["Ürün Kodu", "Aralık Kodu"],
      ["ST001", "25-35"],
      ["ST002", "38-45"],
      ["ST003", "40-50"],
    ]

    // Excel workbook oluştur
    const worksheet = XLSX.utils.aoa_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ürün-Aralık Dağılım")

    // Excel dosyasını buffer'a çevir
    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="urun-aralik-dagilim-sablonu.xlsx"',
      },
    })
  } catch (error) {
    console.error("Şablon oluşturma hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
