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
    const featureMap = new Map<string, Set<string>>()
    featureDictionary.forEach((fd) => {
      if (!featureMap.has(fd.name)) {
        featureMap.set(fd.name, new Set())
      }
      featureMap.get(fd.name)!.add(fd.attribute)
    })

    // Segment map - hem case-sensitive hem case-insensitive eşleştirme için
    const segmentMap = new Map<string, string>()
    const segmentMapLower = new Map<string, string>() // Case-insensitive lookup için
    segments.forEach((s) => {
      segmentMap.set(s.name, s.id)
      segmentMapLower.set(s.name.toLowerCase().trim(), s.id) // Case-insensitive key
    })
    
    // Debug: Segment map'i logla
    console.log("Segment Map:", Array.from(segmentMap.entries()))
    console.log("Segment Map Lower:", Array.from(segmentMapLower.entries()))

    const rangeMap = new Map<string, string>()
    ranges.forEach((r) => rangeMap.set(r.name, r.id))

    // Assortment map - hem case-sensitive hem case-insensitive eşleştirme için
    const assortmentMap = new Map<string, string>()
    const assortmentMapLower = new Map<string, string>() // Case-insensitive lookup için
    assortments.forEach((a) => {
      assortmentMap.set(a.code, a.id)
      assortmentMapLower.set(a.code.toLowerCase().trim(), a.id) // Case-insensitive key
    })
    console.log("[DEBUG] Assortment Map:", Array.from(assortmentMap.entries()))
    console.log("[DEBUG] Assortment Map Lower:", Array.from(assortmentMapLower.entries()))
    console.log("[DEBUG] Available assortment codes:", Array.from(assortmentMap.keys()))

    const errors: { row: number; message: string }[] = []
    let savedCount = 0
    const savedProducts: any[] = []

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const productCode = row["Product Code"] || row["productCode"] || row["ProductCode"]

      if (!productCode || !productCode.toString().trim()) {
        errors.push({ row: i + 2, message: "Product Code boş olamaz" })
        continue
      }

      const trimmedCode = productCode.toString().trim()

      try {
        // Product upsert - code + seasonId kombinasyonu unique
        const product = await prisma.product.upsert({
          where: { 
            code_seasonId: {
              code: trimmedCode,
              seasonId: seasonId
            }
          },
          update: {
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
            imageUrl: null, // Product code ile eşleşen görsel path - sonra eklenebilir
            updatedAt: new Date(),
          },
          create: {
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
          },
        })

        // PSF Döviz kaydet
        const psfDoviz = row["PSF Döviz"] || row["psf döviz"] || row["PSF Doviz"]
        if (psfDoviz) {
          const parsed = parsePSFDoviz(psfDoviz.toString())
          if (parsed) {
            await prisma.productPrice.upsert({
              where: {
                productId_seasonId_currency: {
                  productId: product.id,
                  seasonId,
                  currency: parsed.currency,
                },
              },
              update: {
                price: parsed.price,
                updatedAt: new Date(),
              },
              create: {
                productId: product.id,
                seasonId,
                currency: parsed.currency,
                price: parsed.price,
              },
            })
          }
        }

        // PSF TRY kaydet
        const psfTry = row["PSF TRY"] || row["psf try"] || row["PSF Try"]
        if (psfTry) {
          const tryValue = parseFloat(psfTry.toString())
          if (!isNaN(tryValue) && tryValue >= 0) {
            await prisma.productPrice.upsert({
              where: {
                productId_seasonId_currency: {
                  productId: product.id,
                  seasonId,
                  currency: "PSF TRY",
                },
              },
              update: {
                price: tryValue,
                updatedAt: new Date(),
              },
              create: {
                productId: product.id,
                seasonId,
                currency: "PSF TRY",
                price: tryValue,
              },
            })
          }
        }

        // Segment kayıtları (mevcut segmentleri sil, yenilerini ekle)
        const segmentStr = row["Segment"] || row["segment"]
        if (segmentStr) {
          // Mevcut segmentleri sil
          await prisma.productSegment.deleteMany({
            where: {
              productId: product.id,
              seasonId,
            },
          })

          // Yeni segmentleri ekle
          const segmentNames = segmentStr
            .toString()
            .split(",")
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0)

          for (const segmentName of segmentNames) {
            const trimmedSegmentName = segmentName.trim()
            
            // Önce case-sensitive arama
            let segmentId = segmentMap.get(trimmedSegmentName)
            
            // Bulunamazsa case-insensitive arama
            if (!segmentId) {
              segmentId = segmentMapLower.get(trimmedSegmentName.toLowerCase())
            }
            
            if (segmentId) {
              try {
                await prisma.productSegment.upsert({
                  where: {
                    productId_segmentId_seasonId: {
                      productId: product.id,
                      segmentId,
                      seasonId,
                    },
                  },
                  update: {},
                  create: {
                    productId: product.id,
                    segmentId,
                    seasonId,
                  },
                })
                console.log(`Segment kaydedildi: "${trimmedSegmentName}" -> ${segmentId} (Product: ${trimmedCode}, Season: ${seasonId})`)
              } catch (error: any) {
                console.error(`Segment kaydedilirken hata: "${trimmedSegmentName}" (Product: ${trimmedCode})`, error)
              }
            } else {
              // Segment bulunamadı - log ekle (sessizce atlama yerine)
              console.warn(`Segment bulunamadı: "${trimmedSegmentName}" (Product Code: ${trimmedCode})`)
              console.warn(`Mevcut segmentler:`, Array.from(segmentMap.keys()))
            }
          }
        }

        // Range kaydı
        const rangeStr = row["Aralık"] || row["aralık"] || row["Range"]
        if (rangeStr) {
          const rangeName = rangeStr.toString().trim()
          const rangeId = rangeMap.get(rangeName)
          if (rangeId) {
            await prisma.productRange.upsert({
              where: {
                productId_rangeId_seasonId: {
                  productId: product.id,
                  rangeId,
                  seasonId,
                },
              },
              update: {},
              create: {
                productId: product.id,
                rangeId,
                seasonId,
              },
            })
          }
        }

        // Assortment kaydı (Önerilen Asorti)
        // Excel'deki farklı kolon adı varyasyonlarını dene
        const assortmentStr = row["Önerilen Asorti"] || 
                              row["önerilen asorti"] || 
                              row["Önerilen Asorti"] || 
                              row["ÖnerilenAsorti"] ||
                              row["Recommended Assortment"] ||
                              row["recommendedAssortment"] ||
                              row["RecommendedAssortment"] ||
                              row["Asorti"] ||
                              row["asorti"]
        
        if (assortmentStr) {
          const assortmentCode = assortmentStr.toString().trim()
          console.log(`[DEBUG] Row ${i + 2} (Product: ${trimmedCode}): Found assortment string: "${assortmentCode}"`)
          
          // Önce case-sensitive arama
          let assortmentId = assortmentMap.get(assortmentCode)
          
          // Bulunamazsa case-insensitive arama
          if (!assortmentId) {
            assortmentId = assortmentMapLower.get(assortmentCode.toLowerCase())
            if (assortmentId) {
              console.log(`[DEBUG] Assortment found via case-insensitive lookup: "${assortmentCode}"`)
            }
          }
          
          if (assortmentId) {
            // Mevcut kayıt kontrolü - eğer varsa atla (ek asorti eklenmez, sadece ilk kez eklenir)
            const existing = await prisma.productAssortment.findFirst({
              where: {
                productId: product.id,
                assortmentId,
                seasonId,
              },
            })

            if (!existing) {
              await prisma.productAssortment.create({
                data: {
                  productId: product.id,
                  assortmentId,
                  seasonId,
                },
              })
              console.log(`[SUCCESS] ProductAssortment kaydedildi: ${assortmentCode} -> ${assortmentId} (Product: ${trimmedCode}, Season: ${seasonId})`)
            } else {
              console.log(`[SKIP] ProductAssortment zaten mevcut: ${assortmentCode} (Product: ${trimmedCode})`)
            }
          } else {
            console.warn(`[WARN] Assortment bulunamadı: "${assortmentCode}" (Product Code: ${trimmedCode})`)
            console.warn(`[WARN] Mevcut asorti kodları:`, Array.from(assortmentMap.keys()))
          }
        } else {
          // Debug: Excel'deki tüm kolon adlarını göster (ilk satırda)
          if (i === 0) {
            console.log(`[DEBUG] Excel kolon adları:`, Object.keys(row))
          }
        }

        savedCount++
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
      } catch (error: any) {
        console.error(`Row ${i + 2} save error:`, error)
        errors.push({
          row: i + 2,
          message: error.message || "Kayıt sırasında bir hata oluştu",
        })
      }
    }

    // Log kaydı
    await createLog({
      userId: session.user.id,
      userName: session.user.name || session.user.email,
      userEmail: session.user.email,
      action: "upload_products",
      entity: "Product",
      description: `${savedCount} adet ürün kaydı yüklendi (Sezon: ${seasonId})`,
      path: "/api/products/upload/step2",
      method: "POST",
    })

    return NextResponse.json({
      success: true,
      savedCount,
      errorCount: errors.length,
      savedProducts: savedProducts,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error: any) {
    console.error("Step 2 save error:", error)
    return NextResponse.json(
      { error: error.message || "Kayıt sırasında bir hata oluştu" },
      { status: 500 }
    )
  }
}
