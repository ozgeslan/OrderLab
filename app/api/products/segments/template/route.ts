import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import * as XLSX from "xlsx"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Örnek şablon oluştur
    const templateData = [
      {
        "Ürün Kodu": "100",
        "Segment Adı": "A",
      },
      {
        "Ürün Kodu": "200",
        "Segment Adı": "A",
      },
      {
        "Ürün Kodu": "103",
        "Segment Adı": "B",
      },
      {
        "Ürün Kodu": "104",
        "Segment Adı": "C",
      },
      {
        "Ürün Kodu": "105",
        "Segment Adı": "A, B", // Çoklu segment örneği
      },
    ]

    const worksheet = XLSX.utils.json_to_sheet(templateData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ürün Segment")

    // Excel dosyasını buffer olarak oluştur
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="urun-segment-sablonu.xlsx"',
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
