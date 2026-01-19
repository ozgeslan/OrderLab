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

    // Örnek veri
    const sampleData = [
      {
        Name: "PACE",
        Attribute: "Slow",
        Description: "Yavaş tempo",
      },
      {
        Name: "PACE",
        Attribute: "Medium",
        Description: "Orta tempo",
      },
      {
        Name: "PACE",
        Attribute: "Fast",
        Description: "Hızlı tempo",
      },
      {
        Name: "DISTANCE",
        Attribute: "5K",
        Description: "5 kilometre",
      },
      {
        Name: "DISTANCE",
        Attribute: "10K",
        Description: "10 kilometre",
      },
      {
        Name: "DISTANCE",
        Attribute: "Marathon",
        Description: "Maraton",
      },
      {
        Name: "SURFACE",
        Attribute: "Road",
        Description: "Yol",
      },
      {
        Name: "SURFACE",
        Attribute: "Trail",
        Description: "Doğa yolu",
      },
      {
        Name: "RUNNER",
        Attribute: "Beginner",
        Description: "Başlangıç seviyesi",
      },
      {
        Name: "RUNNER",
        Attribute: "Intermediate",
        Description: "Orta seviye",
      },
      {
        Name: "RUNNER",
        Attribute: "Advanced",
        Description: "İleri seviye",
      },
    ]

    // Excel oluştur
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.json_to_sheet(sampleData)

    // Sütun genişliklerini ayarla
    worksheet["!cols"] = [
      { wch: 15 }, // Name
      { wch: 20 }, // Attribute
      { wch: 30 }, // Description
    ]

    XLSX.utils.book_append_sheet(workbook, worksheet, "Feature Dictionary")

    // Buffer'a yaz
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="feature_dictionary_template.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Template generation error:", error)
    return NextResponse.json(
      { error: error.message || "Şablon oluşturulurken bir hata oluştu" },
      { status: 500 }
    )
  }
}
