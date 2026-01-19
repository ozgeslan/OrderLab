import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

interface PreviewRow {
  row: number
  productCode: string
  segment: string
  isValid: boolean
  error: string | null
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return NextResponse.json({ error: "Dosya bulunamadı" }, { status: 400 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer, { type: "buffer" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" })

    // Başlık satırını atla
    const rows = data.slice(1) as any[][]

    // Tüm ürün kodlarını ve segment adlarını getir (validasyon için - Bulk API ile aynı mantık)
    const [allProducts, allSegments] = await Promise.all([
      prisma.product.findMany({
        select: { code: true },
      }),
      prisma.segment.findMany({
        where: { status: "Aktif" },
        select: { id: true, name: true }, // ID'yi de al (Bulk API ile aynı)
      }),
    ])

    const productCodes = new Set(allProducts.map((p) => p.code))
    const segmentMap = new Map(allSegments.map((s) => [s.name, s.id]))
    // Case-insensitive segment map ekle (Bulk API ile aynı mantık)
    const segmentMapLower = new Map<string, string>()
    allSegments.forEach((s) => {
      segmentMapLower.set(s.name.toLowerCase(), s.id)
    })

    const preview: PreviewRow[] = []

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNumber = i + 2 // Excel satır numarası (başlık + 1)

      // Sütun indeksleri (Excel'deki sütun sırasına göre)
      const productCode = row[0]?.toString().trim() || "" // Ürün Kodu
      const segmentValue = row[1]?.toString().trim() || "" // Segment Adı

      const errors: string[] = []

      // Ürün kodu kontrolü
      if (!productCode) {
        errors.push("Ürün kodu boş olamaz")
      } else if (!productCodes.has(productCode)) {
        errors.push(`Ürün kodu '${productCode}' bulunamadı`)
      }

      // Segment kontrolü (Bulk API ile aynı mantık - ID kontrolü de yap)
      if (!segmentValue) {
        errors.push("Segment adı boş olamaz")
      } else {
        // Virgülle ayrılmış segmentleri kontrol et
        const segments = segmentValue.split(",").map((s) => s.trim()).filter((s) => s)
        if (segments.length === 0) {
          errors.push("En az bir segment adı girilmelidir")
        } else {
          // Her segment adının geçerli olup olmadığını kontrol et (Bulk API ile aynı mantık)
          const invalidSegments: string[] = []
          for (const segmentName of segments) {
            let segmentId = segmentMap.get(segmentName) // Case-sensitive önce dene

            if (!segmentId) {
              segmentId = segmentMapLower.get(segmentName.toLowerCase()) // Case-insensitive dene
            }

            if (!segmentId) {
              invalidSegments.push(segmentName)
            }
          }
          if (invalidSegments.length > 0) {
            errors.push(`Geçersiz segment adları: ${invalidSegments.join(", ")}`)
          }
        }
      }

      preview.push({
        row: rowNumber,
        productCode,
        segment: segmentValue,
        isValid: errors.length === 0,
        error: errors.length > 0 ? errors.join("; ") : null,
      })
    }

    return NextResponse.json({ preview })
  } catch (error: any) {
    console.error("Validasyon hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
