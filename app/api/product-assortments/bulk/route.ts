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
      seasonId = session.seasonId
    }

    if (!seasonId) {
      return NextResponse.json({ error: "Sezon bilgisi bulunamadı" }, { status: 400 })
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

    // Tüm ürünleri ve asortileri getir
    const [allProducts, allAssortments] = await Promise.all([
      prisma.product.findMany({
        where: { seasonId },
        select: { id: true, code: true },
      }),
      prisma.assortment.findMany({
        where: { status: "Aktif" },
        select: { id: true, code: true },
      }),
    ])

    const productMap = new Map(allProducts.map((p) => [p.code, p.id]))
    const assortmentMap = new Map(allAssortments.map((a) => [a.code, a.id]))

    const results: any[] = []
    const errors: any[] = []
    let savedCount = 0

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNumber = i + 2

      const productCode = row[0]?.toString().trim() || ""
      const assortmentCode = row[1]?.toString().trim() || ""

      // Validasyon
      if (!productCode || !productMap.has(productCode)) {
        errors.push({
          row: rowNumber,
          productCode,
          error: `Ürün kodu '${productCode}' bulunamadı`,
        })
        continue
      }

      if (!assortmentCode || !assortmentMap.has(assortmentCode)) {
        errors.push({
          row: rowNumber,
          productCode,
          error: `Asorti kodu '${assortmentCode}' bulunamadı`,
        })
        continue
      }

      const productId = productMap.get(productCode)!
      const assortmentId = assortmentMap.get(assortmentCode)!

      // Ürün-asorti eşleşmesini kaydet (mevcut asorti silinmez, ek asorti eklenir)
      try {
        // Mevcut kaydı kontrol et
        const existing = await prisma.productAssortment.findFirst({
          where: {
            productId,
            assortmentId,
            seasonId,
          },
        })

        if (existing) {
          // Zaten var, skip
          console.log(`[Bulk Upload] Product assortment already exists for product ${productCode}: ${assortmentCode}`)
          errors.push({
            row: rowNumber,
            productCode,
            error: `Bu ürün-asorti kombinasyonu zaten tanımlı`,
          })
          continue
        }

        // Create: Yeni kayıt oluştur (ek asorti)
        await prisma.productAssortment.create({
          data: {
            productId,
            assortmentId,
            seasonId,
          },
        })
        console.log(`[Bulk Upload] Created product assortment for product ${productCode}: ${assortmentCode}`)

        savedCount++
        results.push({
          row: rowNumber,
          productCode,
          assortmentCode,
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
        action: "upload_product_assortments",
        description: `${savedCount} adet ürün-asorti eşleşmesi yüklendi`,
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
    console.error("Toplu ürün-asorti girişi hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
