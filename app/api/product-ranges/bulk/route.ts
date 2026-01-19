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

    // Tüm ürünleri ve aralıkları getir
    const [allProducts, allRanges] = await Promise.all([
      prisma.product.findMany({
        select: { id: true, code: true },
      }),
      prisma.range.findMany({
        where: { status: "Aktif" },
        select: { id: true, name: true },
      }),
    ])

    const productMap = new Map(allProducts.map((p) => [p.code, p.id]))
    const rangeMap = new Map(allRanges.map((r) => [r.name, r.id]))

    const results: any[] = []
    const errors: any[] = []
    let savedCount = 0

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNumber = i + 2

      const productCode = row[0]?.toString().trim() || ""
      const rangeCode = row[1]?.toString().trim() || ""

      // Validasyon
      if (!productCode || !productMap.has(productCode)) {
        errors.push({
          row: rowNumber,
          productCode,
          error: `Ürün kodu '${productCode}' bulunamadı`,
        })
        continue
      }

      if (!rangeCode || !rangeMap.has(rangeCode)) {
        errors.push({
          row: rowNumber,
          productCode,
          error: `Aralık kodu '${rangeCode}' bulunamadı`,
        })
        continue
      }

      const productId = productMap.get(productCode)!
      const rangeId = rangeMap.get(rangeCode)!

      // Ürün-aralık eşleşmesini kaydet (update mantığı: eğer varsa güncelle, yoksa oluştur)
      try {
        // Mevcut kaydı kontrol et
        const existing = await prisma.productRange.findFirst({
          where: {
            productId,
            seasonId,
          },
        })

        if (existing) {
          // Update: Mevcut aralığı yeni aralık ile güncelle
          await prisma.productRange.update({
            where: { id: existing.id },
            data: {
              rangeId,
            },
          })
          console.log(`[Bulk Upload] Updated product range for product ${productCode}: ${rangeCode}`)
        } else {
          // Create: Yeni kayıt oluştur
          await prisma.productRange.create({
            data: {
              productId,
              rangeId,
              seasonId,
            },
          })
          console.log(`[Bulk Upload] Created product range for product ${productCode}: ${rangeCode}`)
        }

        savedCount++
        results.push({
          row: rowNumber,
          productCode,
          rangeCode,
        })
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
        action: "upload_product_ranges",
        description: `${savedCount} adet ürün-aralık eşleşmesi yüklendi`,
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
    console.error("Toplu ürün-aralık girişi hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
