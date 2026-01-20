import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { createLog } from "@/lib/log"
import * as XLSX from "xlsx"

// PSF Döviz format parse fonksiyonu
function parsePSFDoviz(value: string | undefined): { price: number; currency: string } | null {
  if (!value || !value.toString().trim()) return null
  
  const trimmed = value.toString().trim()
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s+(Dolar|Euro|Sterlin)$/i)
  
  if (match) {
    const price = parseFloat(match[1])
    const currency = match[2].charAt(0).toUpperCase() + match[2].slice(1).toLowerCase()
    return { price, currency }
  }
  
  return null
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // seasonId session'dan alınır - kullanıcı giriş yaparken sezon seçmiş olmalı
    const seasonId = session.seasonId
    
    if (!seasonId) {
      return NextResponse.json({ 
        error: "Sezon seçilmemiş. Lütfen önce bir sezon seçin." 
      }, { status: 400 })
    }
    
    // Sezonun var olduğunu doğrula
    const season = await prisma.season.findUnique({
      where: { id: seasonId }
    })
    
    if (!season) {
      return NextResponse.json({ 
        error: "Seçilen sezon bulunamadı" 
      }, { status: 400 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return NextResponse.json({ error: "Dosya bulunamadı" }, { status: 400 })
    }

    // Excel dosyasını parse et
    const buffer = await file.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: "buffer" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const data = XLSX.utils.sheet_to_json(worksheet) as any[]

    console.log(`[BATCH] Toplam ${data.length} satır işlenecek`)

    // Master data yükle
    const [
      featureDictionary,
      segments,
      ranges,
      assortments,
    ] = await Promise.all([
      prisma.featureDictionary.findMany(),
      prisma.segment.findMany({ where: { status: "Aktif" } }),
      prisma.range.findMany({ where: { status: "Aktif" } }),
      prisma.assortment.findMany({ where: { status: "Aktif" } }),
    ])

    // Lookup maps
    const segmentMap = new Map<string, string>()
    const segmentMapLower = new Map<string, string>()
    segments.forEach((s) => {
      segmentMap.set(s.name, s.id)
      segmentMapLower.set(s.name.toLowerCase().trim(), s.id)
    })

    const rangeMap = new Map<string, string>()
    ranges.forEach((r) => rangeMap.set(r.name, r.id))

    const assortmentMap = new Map<string, string>()
    const assortmentMapLower = new Map<string, string>()
    assortments.forEach((a) => {
      assortmentMap.set(a.code, a.id)
      assortmentMapLower.set(a.code.toLowerCase().trim(), a.id)
    })

    const errors: { row: number; message: string }[] = []
    const savedProducts: any[] = []

    // BATCH ARRAYS - Tüm verileri topla, sonra tek seferde kaydet
    const productsToCreate: any[] = []
    const productsToUpdate: Array<{ where: any; data: any }> = []
    const productCodes: string[] = []
    const pricesToUpsert: Array<{ productCode: string; currency: string; price: number }> = []
    const segmentsToDelete: Set<string> = new Set() // Product code'lar
    const segmentsToCreate: Array<{ productCode: string; segmentId: string }> = []
    const rangesToUpsert: Array<{ productCode: string; rangeId: string }> = []
    const assortmentsToCreate: Array<{ productCode: string; assortmentId: string }> = []

    // Önce tüm ürün kodlarını topla
    const productCodeSet = new Set<string>()
    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const productCode = row["Product Code"] || row["productCode"] || row["ProductCode"]
      if (productCode && productCode.toString().trim()) {
        productCodeSet.add(productCode.toString().trim())
      }
    }

    console.log(`[BATCH] ${productCodeSet.size} benzersiz ürün kodu bulundu`)

    // Mevcut ürünleri toplu olarak getir
    const existingProducts = await prisma.product.findMany({
      where: {
        code: { in: Array.from(productCodeSet) },
        seasonId: seasonId
      },
      select: { id: true, code: true }
    })
    const existingProductMap = new Map<string, string>()
    existingProducts.forEach(p => existingProductMap.set(p.code, p.id))

    console.log(`[BATCH] ${existingProducts.length} mevcut ürün bulundu`)

    // Verileri hazırla (batch için)
    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const productCode = row["Product Code"] || row["productCode"] || row["ProductCode"]

      if (!productCode || !productCode.toString().trim()) {
        errors.push({ row: i + 2, message: "Product Code boş olamaz" })
        continue
      }

      const trimmedCode = productCode.toString().trim()
      const isExisting = existingProductMap.has(trimmedCode)

      // Product data hazırla
      const productData = {
        code: trimmedCode,
        seasonId: seasonId,
        brand: row["Brand"]?.toString().trim() || null,
        styleCode: row["Style Code"]?.toString().trim() || null,
        colorCode: row["Color Code"]?.toString().trim() || null,
        colorDescription: row["Color Description"]?.toString().trim() || null,
        name: row["Name"]?.toString().trim() || "",
        modelName: row["Model Name"]?.toString().trim() || null,
        collectionName: row["Collection Name"]?.toString().trim() || null,
        description: row["Description"]?.toString().trim() || null,
        productGroup: row["Product Group"]?.toString().trim() || null,
        gender: row["Gender"]?.toString().trim() || null,
        division: row["Division"]?.toString().trim() || null,
        subCategory: row["Sub-Category"]?.toString().trim() || null,
        productTypeL1: row["Product Type L1"]?.toString().trim() || null,
        productTypeL2: row["Product Type L2"]?.toString().trim() || null,
        productTypeL3: row["Product Type L3"]?.toString().trim() || null,
        fitType: row["Fit Type"]?.toString().trim() || null,
        sub1: row["SUB1"]?.toString().trim() || null,
        sub2: row["SUB2"]?.toString().trim() || null,
        waterproofing: row["Waterproofing"]?.toString().trim() || null,
        heelHeight: row["Heel Height"]?.toString().trim() || null,
        carbonPlate: row["Carbon Plate"]?.toString().trim() || null,
        pronationType: row["Pronation Type"]?.toString().trim() || null,
        cushioning: row["Cushioning"]?.toString().trim() || null,
        pace: row["Pace"]?.toString().trim() || null,
        distance: row["Distance"]?.toString().trim() || null,
        surface: row["Surface"]?.toString().trim() || null,
        runner: row["Runner"]?.toString().trim() || null,
        wtw: row["WTW"]?.toString().trim() || null,
        drop: row["DROP"]?.toString().trim() || null,
        recommendedAssortment: row["Önerilen Asorti"]?.toString().trim() || null,
        status: row["Statu"]?.toString().trim() === "1" ? "Aktif" : "Pasif",
        marketingLevel: row["Marketing Level"]?.toString().trim().toUpperCase() === "X" ? "X" : null,
        statusChangeReason: row["Statu"]?.toString().trim() === "0" ? row["Değişiklik Nedeni"]?.toString().trim() || null : null,
        imageUrl: null,
      }

      if (isExisting) {
        productsToUpdate.push({
          where: { 
            code_seasonId: { 
              code: trimmedCode, 
              seasonId 
            } 
          },
          data: { ...productData, updatedAt: new Date() }
        })
      } else {
        productsToCreate.push(productData)
      }

      productCodes.push(trimmedCode)

      // PSF Döviz
      const psfDoviz = row["PSF Döviz"] || row["psf döviz"] || row["PSF Doviz"]
      if (psfDoviz) {
        const parsed = parsePSFDoviz(psfDoviz.toString())
        if (parsed) {
          pricesToUpsert.push({
            productCode: trimmedCode,
            currency: parsed.currency,
            price: parsed.price,
          })
        }
      }

      // PSF TRY
      const psfTry = row["PSF TRY"] || row["psf try"] || row["PSF Try"]
      if (psfTry) {
        const tryValue = parseFloat(psfTry.toString())
        if (!isNaN(tryValue) && tryValue >= 0) {
          pricesToUpsert.push({
            productCode: trimmedCode,
            currency: "PSF TRY",
            price: tryValue,
          })
        }
      }

      // Segment kayıtları
      const segmentStr = row["Segment"] || row["segment"]
      if (segmentStr) {
        const segmentNames = segmentStr
          .toString()
          .split(",")
          .map((s: string) => s.trim())
          .filter((s: string) => s.length > 0)

        segmentsToDelete.add(trimmedCode)
        
        for (const segmentName of segmentNames) {
          const trimmedSegmentName = segmentName.trim()
          let segmentId = segmentMap.get(trimmedSegmentName)
          if (!segmentId) {
            segmentId = segmentMapLower.get(trimmedSegmentName.toLowerCase())
          }
          if (segmentId) {
            segmentsToCreate.push({
              productCode: trimmedCode,
              segmentId,
            })
          }
        }
      }

      // Range kaydı
      const rangeStr = row["Aralık"] || row["aralık"] || row["Range"]
      if (rangeStr) {
        const rangeName = rangeStr.toString().trim()
        const rangeId = rangeMap.get(rangeName)
        if (rangeId) {
          rangesToUpsert.push({
            productCode: trimmedCode,
            rangeId,
          })
        }
      }

      // Assortment kaydı
      const assortmentStr = row["Önerilen Asorti"] || 
                            row["önerilen asorti"] || 
                            row["ÖnerilenAsorti"] ||
                            row["Recommended Assortment"] ||
                            row["recommendedAssortment"] ||
                            row["RecommendedAssortment"] ||
                            row["Asorti"] ||
                            row["asorti"]
      if (assortmentStr) {
        const assortmentCode = assortmentStr.toString().trim()
        let assortmentId = assortmentMap.get(assortmentCode)
        if (!assortmentId) {
          assortmentId = assortmentMapLower.get(assortmentCode.toLowerCase())
        }
        if (assortmentId) {
          assortmentsToCreate.push({
            productCode: trimmedCode,
            assortmentId,
          })
        }
      }

      savedProducts.push({
        code: trimmedCode,
        name: row["Name"]?.toString().trim() || trimmedCode,
        brand: row["Brand"]?.toString().trim() || null,
        styleCode: row["Style Code"]?.toString().trim() || null,
        colorCode: row["Color Code"]?.toString().trim() || null,
        colorDescription: row["Color Description"]?.toString().trim() || null,
        modelName: row["Model Name"]?.toString().trim() || null,
        collectionName: row["Collection Name"]?.toString().trim() || null,
        productGroup: row["Product Group"]?.toString().trim() || null,
        gender: row["Gender"]?.toString().trim() || null,
        division: row["Division"]?.toString().trim() || null,
        subCategory: row["Sub-Category"]?.toString().trim() || null,
        productTypeL1: row["Product Type L1"]?.toString().trim() || null,
        productTypeL2: row["Product Type L2"]?.toString().trim() || null,
        productTypeL3: row["Product Type L3"]?.toString().trim() || null,
        fitType: row["Fit Type"]?.toString().trim() || null,
        sub1: row["SUB1"]?.toString().trim() || null,
        sub2: row["SUB2"]?.toString().trim() || null,
        waterproofing: row["Waterproofing"]?.toString().trim() || null,
        heelHeight: row["Heel Height"]?.toString().trim() || null,
        carbonPlate: row["Carbon Plate"]?.toString().trim() || null,
        pronationType: row["Pronation Type"]?.toString().trim() || null,
        cushioning: row["Cushioning"]?.toString().trim() || null,
        pace: row["Pace"]?.toString().trim() || null,
        distance: row["Distance"]?.toString().trim() || null,
        surface: row["Surface"]?.toString().trim() || null,
        runner: row["Runner"]?.toString().trim() || null,
        wtw: row["WTW"]?.toString().trim() || null,
        drop: row["DROP"]?.toString().trim() || null,
        recommendedAssortment: row["Önerilen Asorti"]?.toString().trim() || null,
        segment: row["Segment"]?.toString().trim() || null,
        range: row["Aralık"]?.toString().trim() || null,
        psfDoviz: row["PSF Döviz"]?.toString().trim() || null,
        psfTry: row["PSF TRY"]?.toString().trim() || null,
        marketingLevel: row["Marketing Level"]?.toString().trim() || null,
        status: row["Statu"]?.toString().trim() || null,
      })
    }

    console.log(`[BATCH] Hazırlanan veriler: ${productsToCreate.length} yeni, ${productsToUpdate.length} güncelleme, ${pricesToUpsert.length} fiyat`)

    // BATCH OPERATIONS - Optimize edilmiş transaction
    const startTime = Date.now()
    
    // 1. Products - CreateMany (yeni ürünler) - Tek seferde
    if (productsToCreate.length > 0) {
      console.log(`[BATCH] ${productsToCreate.length} yeni ürün oluşturuluyor...`)
      await prisma.product.createMany({
        data: productsToCreate,
        skipDuplicates: true
      })
    }

    // 2. Products - UpdateMany (mevcut ürünler) - Daha büyük batch size
    if (productsToUpdate.length > 0) {
      console.log(`[BATCH] ${productsToUpdate.length} ürün güncelleniyor...`)
      const batchSize = 500 // Artırıldı: 100 -> 500
      for (let i = 0; i < productsToUpdate.length; i += batchSize) {
        const batch = productsToUpdate.slice(i, i + batchSize)
        await Promise.all(
          batch.map(update => prisma.product.update(update))
        )
      }
    }

    // 3. Product ID'leri al (fiyat ve ilişkiler için gerekli)
    const allProducts = await prisma.product.findMany({
      where: {
        code: { in: productCodes },
        seasonId: seasonId
      },
      select: { id: true, code: true }
    })
    const productIdMap = new Map<string, string>()
    allProducts.forEach(p => productIdMap.set(p.code, p.id))

    // 4. ProductPrices - Batch upsert (daha büyük batch)
    if (pricesToUpsert.length > 0) {
      console.log(`[BATCH] ${pricesToUpsert.length} fiyat kaydediliyor...`)
      const batchSize = 500 // Artırıldı: 200 -> 500
      for (let i = 0; i < pricesToUpsert.length; i += batchSize) {
        const batch = pricesToUpsert.slice(i, i + batchSize)
        await Promise.all(
          batch.map(price => {
            const productId = productIdMap.get(price.productCode)
            if (!productId) return Promise.resolve()
            
            return prisma.productPrice.upsert({
              where: {
                productId_seasonId_currency: {
                  productId,
                  seasonId,
                  currency: price.currency,
                },
              },
              update: {
                price: price.price,
                updatedAt: new Date(),
              },
              create: {
                productId,
                seasonId,
                currency: price.currency,
                price: price.price,
              },
            })
          })
        )
      }
    }

    // 5. ProductSegments - Önce sil, sonra ekle
    if (segmentsToDelete.size > 0) {
      const segmentsToDeleteProductIds = Array.from(segmentsToDelete)
        .map(code => productIdMap.get(code))
        .filter(id => id !== undefined) as string[]

      if (segmentsToDeleteProductIds.length > 0) {
        await prisma.productSegment.deleteMany({
          where: {
            productId: { in: segmentsToDeleteProductIds },
            seasonId: seasonId,
          },
        })
      }
    }

    if (segmentsToCreate.length > 0) {
      console.log(`[BATCH] ${segmentsToCreate.length} segment kaydediliyor...`)
      const segmentsToInsert = segmentsToCreate
        .map(s => {
          const productId = productIdMap.get(s.productCode)
          if (!productId) return null
          return {
            productId,
            segmentId: s.segmentId,
            seasonId: seasonId,
          }
        })
        .filter(s => s !== null) as any[]

      if (segmentsToInsert.length > 0) {
        await prisma.productSegment.createMany({
          data: segmentsToInsert,
          skipDuplicates: true
        })
      }
    }

    // 6. ProductRanges - Batch upsert (daha büyük batch)
    if (rangesToUpsert.length > 0) {
      console.log(`[BATCH] ${rangesToUpsert.length} aralık kaydediliyor...`)
      const batchSize = 500 // Artırıldı: 200 -> 500
      for (let i = 0; i < rangesToUpsert.length; i += batchSize) {
        const batch = rangesToUpsert.slice(i, i + batchSize)
        await Promise.all(
          batch.map(range => {
            const productId = productIdMap.get(range.productCode)
            if (!productId) return Promise.resolve()
            
            return prisma.productRange.upsert({
              where: {
                productId_rangeId_seasonId: {
                  productId,
                  rangeId: range.rangeId,
                  seasonId,
                },
              },
              update: {},
              create: {
                productId,
                rangeId: range.rangeId,
                seasonId,
              },
            })
          })
        )
      }
    }

    // 7. ProductAssortments - Batch create (skip duplicates)
    if (assortmentsToCreate.length > 0) {
      console.log(`[BATCH] ${assortmentsToCreate.length} asorti kaydediliyor...`)
      const assortmentsToInsert = assortmentsToCreate
        .map(a => {
          const productId = productIdMap.get(a.productCode)
          if (!productId) return null
          return {
            productId,
            assortmentId: a.assortmentId,
            seasonId: seasonId,
          }
        })
        .filter(a => a !== null) as any[]

      if (assortmentsToInsert.length > 0) {
        await prisma.productAssortment.createMany({
          data: assortmentsToInsert,
          skipDuplicates: true
        })
      }
    }

    const endTime = Date.now()
    const duration = ((endTime - startTime) / 1000).toFixed(2)
    console.log(`[BATCH] ✅ Tamamlandı: ${duration}s`)

    const savedCount = productCodes.length

    // Log kaydı
    await createLog({
      userId: session.user.id,
      userName: session.user.name || session.user.email,
      userEmail: session.user.email,
      action: "upload_products",
      entity: "Product",
      description: `${savedCount} adet ürün kaydı yüklendi (Sezon: ${seasonId}) - ${duration}s`,
      path: "/api/products/upload/step2",
      method: "POST",
    })

    return NextResponse.json({
      success: true,
      savedCount,
      errorCount: errors.length,
      savedProducts: savedProducts,
      errors: errors.length > 0 ? errors : undefined,
      duration: `${duration}s`,
    })
  } catch (error: any) {
    console.error("Step 2 save error:", error)
    return NextResponse.json(
      { error: error.message || "Kayıt sırasında bir hata oluştu" },
      { status: 500 }
    )
  }
}
