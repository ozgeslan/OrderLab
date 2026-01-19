import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { createLog } from "@/lib/log"
import * as XLSX from "xlsx"

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    let seasonId = searchParams.get("seasonId")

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

    // Tüm ürünleri ve segmentleri getir
    const [allProducts, allSegments] = await Promise.all([
      prisma.product.findMany({
        select: { id: true, code: true },
      }),
      prisma.segment.findMany({
        where: { status: "Aktif" },
        select: { id: true, name: true },
      }),
    ])

    const productMap = new Map(allProducts.map((p) => [p.code, p.id]))
    const segmentMap = new Map(allSegments.map((s) => [s.name, s.id]))
    // Case-insensitive segment map ekle
    const segmentMapLower = new Map<string, string>()
    allSegments.forEach((s) => {
      segmentMapLower.set(s.name.toLowerCase(), s.id)
    })

    const results: any[] = []
    const errors: any[] = []
    let savedCount = 0

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNumber = i + 2

      const productCode = row[0]?.toString().trim() || ""
      const segmentValue = row[1]?.toString().trim() || ""

      // Validasyon
      if (!productCode || !productMap.has(productCode)) {
        errors.push({
          row: rowNumber,
          productCode,
          error: `Ürün kodu '${productCode}' bulunamadı`,
        })
        continue
      }

      if (!segmentValue) {
        errors.push({
          row: rowNumber,
          productCode,
          error: "Segment adı boş olamaz",
        })
        continue
      }

      const productId = productMap.get(productCode)!
      const segments = segmentValue.split(",").map((s) => s.trim()).filter((s) => s)

      // Segment validasyonu (case-insensitive)
      const invalidSegments: string[] = []
      const validSegmentIds: string[] = []

      console.log(`[Bulk Upload] Processing row ${rowNumber}: Product Code: ${productCode}, Segments: ${segments.join(", ")}`)

      for (const segmentName of segments) {
        let segmentId = segmentMap.get(segmentName) // Case-sensitive önce dene

        if (!segmentId) {
          segmentId = segmentMapLower.get(segmentName.toLowerCase()) // Case-insensitive dene
        }

        if (segmentId) {
          validSegmentIds.push(segmentId)
          console.log(`[Bulk Upload] Segment "${segmentName}" matched with ID: ${segmentId}`)
        } else {
          invalidSegments.push(segmentName)
          console.log(`[Bulk Upload] Segment "${segmentName}" NOT FOUND in database`)
        }
      }

      if (invalidSegments.length > 0) {
        console.log(`[Bulk Upload] Row ${rowNumber} has invalid segments: ${invalidSegments.join(", ")}`)
        errors.push({
          row: rowNumber,
          productCode,
          error: `Geçersiz segment adları: ${invalidSegments.join(", ")}`,
        })
        continue
      }

      // Ürün-segment eşleşmelerini kaydet
      try {
        console.log(`[Bulk Upload] Saving row ${rowNumber}: Product ID: ${productId}, Segment IDs: ${validSegmentIds.join(", ")}, Season ID: ${seasonId}`)
        
        // Mevcut segmentleri sil (bu sezon için)
        const deleteResult = await prisma.productSegment.deleteMany({
          where: {
            productId,
            seasonId,
          },
        })
        console.log(`[Bulk Upload] Deleted ${deleteResult.count} existing segments for product ${productCode}`)

        // Yeni segmentleri ekle (her biri için upsert kullan)
        if (validSegmentIds.length > 0) {
          let createdCount = 0
          for (const segmentId of validSegmentIds) {
            try {
              await prisma.productSegment.upsert({
                where: {
                  productId_segmentId_seasonId: {
                    productId,
                    segmentId,
                    seasonId,
                  },
                },
                update: {},
                create: {
                  productId,
                  segmentId,
                  seasonId,
                },
              })
              createdCount++
            } catch (upsertError: any) {
              // Unique constraint hatası olabilir, ignore et
              console.log(`[Bulk Upload] Segment ${segmentId} already exists for product ${productCode}, skipping`)
            }
          }
          console.log(`[Bulk Upload] Created/Updated ${createdCount} segments for product ${productCode}`)
        } else {
          console.log(`[Bulk Upload] WARNING: No valid segment IDs to create for product ${productCode}`)
        }

        savedCount++
        results.push({
          row: rowNumber,
          productCode,
          segments: segments.join(", "),
        })
        console.log(`[Bulk Upload] Successfully saved row ${rowNumber} for product ${productCode}`)
      } catch (error: any) {
        console.error(`[Bulk Upload] Error saving row ${rowNumber} for product ${productCode}:`, error)
        errors.push({
          row: rowNumber,
          productCode,
          error: error.message || "Kayıt sırasında hata oluştu",
        })
      }
    }

    // Log kaydı
    if (savedCount > 0) {
      await createLog({
        action: "upload_product_segments",
        description: `${savedCount} adet ürün-segment eşleşmesi yüklendi`,
        userId: session.user.id,
        seasonId,
      })
    }

    return NextResponse.json({
      success: true,
      savedCount,
      errorCount: errors.length,
      results,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error: any) {
    console.error("Toplu yükleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
