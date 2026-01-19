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

    // Örnek veri ile şablon oluştur
    const data = [
      ["Aralık Kodu", "Düzenlenen Aralık", "Açıklama", "Statü"],
      ["clx123", "Aralık1", "Güncellenmiş açıklama", "Aktif"],
      ["clx456", "Aralık2", "", "Pasif"],
    ]

    // Excel workbook oluştur
    const worksheet = XLSX.utils.aoa_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Aralık Düzenleme")

    // Excel dosyasını buffer'a çevir
    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="aralik-duzenleme-sablonu.xlsx"',
      },
    })
  } catch (error) {
    console.error("Şablon oluşturma hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
