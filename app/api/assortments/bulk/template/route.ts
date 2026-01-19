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
      ["Asorti Kodu", "Statü", "Beden US", "Miktar"], // Başlık satırı
      ["ASORTI-001", "Aktif", "S", 10],
      ["ASORTI-001", "Aktif", "M", 15],
      ["ASORTI-001", "Aktif", "L", 12],
      ["ASORTI-002", "Aktif", "XS", 5],
      ["ASORTI-002", "Aktif", "S", 8],
      ["ASORTI-002", "Aktif", "M", 10],
    ]

    // Excel workbook oluştur
    const worksheet = XLSX.utils.aoa_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Toplu Asorti Girişi")

    // Excel dosyasını buffer'a çevir
    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="toplu-asorti-giris-sablonu.xlsx"',
      },
    })
  } catch (error) {
    console.error("Şablon oluşturma hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
