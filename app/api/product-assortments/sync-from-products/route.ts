import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

/**
 * Mevcut ürünlerin recommendedAssortment alanından ProductAssortment kayıtları oluşturur
 * Bu endpoint, ürün yükleme sırasında ProductAssortment kaydı oluşturulmamış ürünler için kullanılır
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const seasonId = session.seasonId
    if (!seasonId) {
      return NextResponse.json({ error: "Sezon seçilmemiş. Lütfen önce bir sezon seçin." }, { status: 400 })
    }

    // Tüm asortileri getir
    const assortments = await prisma.assortment.findMany({
      where: { status: "Aktif" },
      select: { id: true, code: true },
    })

    const assortmentMap = new Map<string, string>()
    const assortmentMapLower = new Map<string, string>() // Case-insensitive
    assortments.forEach((a) => {
      assortmentMap.set(a.code, a.id)
      assortmentMapLower.set(a.code.toLowerCase().trim(), a.id)
    })

    console.log("[SYNC] Available assortment codes:", Array.from(assortmentMap.keys()))
    console.log("[SYNC] Available assortment codes (lowercase):", Array.from(assortmentMapLower.keys()))

    // Seçili sezona ait ürünleri getir (recommendedAssortment dolu olanlar)
    const products = await prisma.product.findMany({
      where: {
        seasonId,
        recommendedAssortment: { not: null },
      },
      select: {
        id: true,
        code: true,
        recommendedAssortment: true,
      },
    })

    console.log(`[SYNC] Found ${products.length} products with recommendedAssortment for season ${seasonId}`)

    let createdCount = 0
    let skippedCount = 0
    let errorCount = 0
    const errors: string[] = []

    for (const product of products) {
      if (!product.recommendedAssortment) continue

      const assortmentCode = product.recommendedAssortment.trim()
      
      // Önce case-sensitive arama
      let assortmentId = assortmentMap.get(assortmentCode)
      
      // Bulunamazsa case-insensitive arama
      if (!assortmentId) {
        assortmentId = assortmentMapLower.get(assortmentCode.toLowerCase())
        if (assortmentId) {
          console.log(`[SYNC] Case-insensitive eşleşme: "${assortmentCode}" (Product: ${product.code})`)
        }
      }

      if (!assortmentId) {
        errorCount++
        errors.push(`Ürün ${product.code}: Asorti kodu "${assortmentCode}" bulunamadı`)
        console.warn(`[SYNC] Asorti bulunamadı: "${assortmentCode}" (Product: ${product.code})`)
        console.warn(`[SYNC] Mevcut asorti kodları:`, Array.from(assortmentMap.keys()))
        continue
      }

      // Mevcut kayıt kontrolü
      const existing = await prisma.productAssortment.findFirst({
        where: {
          productId: product.id,
          assortmentId,
          seasonId,
        },
      })

      if (existing) {
        skippedCount++
        console.log(`[SYNC] Zaten mevcut: Product ${product.code} - Assortment ${assortmentCode}`)
        continue
      }

      // Yeni kayıt oluştur
      try {
        await prisma.productAssortment.create({
          data: {
            productId: product.id,
            assortmentId,
            seasonId,
          },
        })
        createdCount++
        console.log(`[SYNC] Oluşturuldu: Product ${product.code} - Assortment ${assortmentCode}`)
      } catch (error: any) {
        errorCount++
        errors.push(`Ürün ${product.code}: ${error.message || "Kayıt oluşturulamadı"}`)
        console.error(`[SYNC] Hata: Product ${product.code}`, error)
      }
    }

    return NextResponse.json({
      success: true,
      message: "Senkronizasyon tamamlandı",
      stats: {
        total: products.length,
        created: createdCount,
        skipped: skippedCount,
        errors: errorCount,
      },
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error: any) {
    console.error("ProductAssortment sync error:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
