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
        Brand: "Nike",
        "Style Code": "ST001",
        "Color Code": "BLK",
        "Color Description": "Black",
        "Product Code": "PROD001",
        Name: "Running Shoe Pro",
        "Model Name": "Air Max",
        "Collection Name": "Spring 2024",
        "Product Group": "Running",
        Gender: "Unisex",
        Division: "Performance",
        "Sub-Category": "Running Shoes",
        "Product Type L1": "Footwear",
        "Product Type L2": "Running",
        "Product Type L3": "Road Running",
        "Fit Type": "Regular",
        SUB1: "SUB1 Value",
        SUB2: "SUB2 Value",
        Waterproofing: "Yes",
        "Heel Height": "Standard",
        "Carbon Plate": "No",
        "Pronation Type": "Neutral",
        Cushioning: "Medium",
        Pace: "Medium",
        Distance: "10K",
        Surface: "Road",
        Runner: "Intermediate",
        WTW: "250g",
        DROP: "8mm",
        "Önerilen Asorti": "ASORT001",
        Segment: "Gold,Silver",
        Aralık: "Range A",
        "PSF Döviz": "100 Dolar",
        "PSF TRY": "3500",
        "Marketing Level": "X",
        Statu: "1",
      },
      {
        Brand: "Adidas",
        "Style Code": "ST002",
        "Color Code": "WHT",
        "Color Description": "White",
        "Product Code": "PROD002",
        Name: "Trail Runner",
        "Model Name": "Ultra Boost",
        "Collection Name": "Spring 2024",
        "Product Group": "Trail",
        Gender: "Men",
        Division: "Outdoor",
        "Sub-Category": "Trail Shoes",
        "Product Type L1": "Footwear",
        "Product Type L2": "Trail",
        "Product Type L3": "Mountain",
        "Fit Type": "Wide",
        SUB1: "",
        SUB2: "",
        Waterproofing: "No",
        "Heel Height": "Low",
        "Carbon Plate": "Yes",
        "Pronation Type": "Overpronation",
        Cushioning: "High",
        Pace: "Fast",
        Distance: "Marathon",
        Surface: "Trail",
        Runner: "Advanced",
        WTW: "280g",
        DROP: "6mm",
        "Önerilen Asorti": "ASORT002",
        Segment: "Platinum",
        Aralık: "Range B",
        "PSF Döviz": "150 Euro",
        "PSF TRY": "5000",
        "Marketing Level": "",
        Statu: "1",
      },
    ]

    // Excel oluştur
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.json_to_sheet(sampleData)

    // Sütun genişliklerini ayarla
    worksheet["!cols"] = [
      { wch: 10 }, // Brand
      { wch: 12 }, // Style Code
      { wch: 12 }, // Color Code
      { wch: 15 }, // Color Description
      { wch: 15 }, // Product Code
      { wch: 25 }, // Name
      { wch: 15 }, // Model Name
      { wch: 18 }, // Collection Name
      { wch: 15 }, // Product Group
      { wch: 10 }, // Gender
      { wch: 15 }, // Division
      { wch: 15 }, // Sub-Category
      { wch: 18 }, // Product Type L1
      { wch: 18 }, // Product Type L2
      { wch: 18 }, // Product Type L3
      { wch: 12 }, // Fit Type
      { wch: 12 }, // SUB1
      { wch: 12 }, // SUB2
      { wch: 15 }, // Waterproofing
      { wch: 12 }, // Heel Height
      { wch: 12 }, // Carbon Plate
      { wch: 15 }, // Pronation Type
      { wch: 12 }, // Cushioning
      { wch: 10 }, // Pace
      { wch: 12 }, // Distance
      { wch: 12 }, // Surface
      { wch: 12 }, // Runner
      { wch: 10 }, // WTW
      { wch: 10 }, // DROP
      { wch: 18 }, // Önerilen Asorti
      { wch: 15 }, // Segment
      { wch: 12 }, // Aralık
      { wch: 15 }, // PSF Döviz
      { wch: 12 }, // PSF TRY
      { wch: 15 }, // Marketing Level
      { wch: 10 }, // Statu
    ]

    XLSX.utils.book_append_sheet(workbook, worksheet, "Products")

    // Buffer'a yaz
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="product_list_template.xlsx"`,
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
