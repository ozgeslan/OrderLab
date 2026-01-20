import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"
import * as XLSX from "xlsx"

// POST: Excel dosyası yükle ve toplu güncelleme yap
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return NextResponse.json(
        { error: "Dosya bulunamadı" },
        { status: 400 }
      )
    }

    // Excel dosyasını parse et
    const buffer = await file.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: "buffer" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    // Başlık satırını otomatik algıla ve ilk satırı atla
    const data = XLSX.utils.sheet_to_json(worksheet, { 
      header: 1, // İlk satırı başlık olarak kullan
      defval: "", // Boş hücreler için varsayılan değer
    }) as any[]
    
    // İlk satırı (başlık satırı) atla ve veriyi parse et
    if (data.length === 0) {
      return NextResponse.json(
        { error: "Excel dosyası boş" },
        { status: 400 }
      )
    }
    
    // Başlık satırını al
    const headers = data[0] as string[]
    const headerIndex = headers.findIndex((h: string) => 
      h && (h.toString().trim().toLowerCase() === "ürün kodu" || 
            h.toString().trim().toLowerCase() === "product code")
    )
    
    if (headerIndex === -1) {
      return NextResponse.json(
        { error: "Excel dosyasında 'Ürün Kodu' kolonu bulunamadı" },
        { status: 400 }
      )
    }
    
    // Veri satırlarını parse et (başlık satırından sonraki satırlar)
    const dataRows = data.slice(1).map((row: any[]) => {
      const rowObj: any = {}
      headers.forEach((header: string, index: number) => {
        if (header) {
          const cellValue = row[index]
          // Excel'den gelen sayısal değerleri koru (1, 2, 3 gibi)
          // Boş hücreler için "" kullan
          rowObj[header] = cellValue !== undefined && cellValue !== null ? cellValue : ""
        }
      })
      return rowObj
    })
    
    console.log(`Excel parse edildi:`)
    console.log(`- Toplam satır: ${dataRows.length}`)
    console.log(`- İlk satır örneği:`, dataRows[0])
    if (dataRows.length > 0) {
      console.log(`- İlk satır Grup 1 değeri:`, dataRows[0]["Grup 1"], `(tip: ${typeof dataRows[0]["Grup 1"]})`)
    }

    if (dataRows.length === 0) {
      return NextResponse.json(
        { error: "Excel dosyasında veri satırı bulunamadı" },
        { status: 400 }
      )
    }

    // Aktif banner'ları ve grupları getir
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
    })
    const groups = await prisma.homePageProductGroup.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
    })
    
    console.log(`Banner ve Grup bilgileri:`)
    console.log(`- Toplam banner: ${banners.length}`)
    banners.forEach(b => console.log(`  - Banner: ${b.name} (ID: ${b.id})`))
    console.log(`- Toplam grup: ${groups.length}`)
    groups.forEach(g => console.log(`  - Grup: ${g.name} (ID: ${g.id}, Order: ${g.order})`))
    
    // Banner bulunamadığında hata ver, fallback kullanma
    // Çünkü fallback kullanılırsa tüm ürünler yanlış banner'a kaydedilir
    groups.forEach((group) => {
      const matchingBanner = banners.find((b) => b.name === group.name)
      if (!matchingBanner) {
        console.error(`KRİTİK: Grup için banner bulunamadı: ${group.name}`)
        console.error(`Lütfen admin panelinde "Giriş Ekranı Tasarım" veya "Bayi Panel Ekran Tasarımı" ekranında "${group.name}" isimli bir Banner oluşturun.`)
      }
    })

    // Banner name -> ID mapping
    const bannerNameToId = new Map<string, string>()
    banners.forEach((banner) => {
      bannerNameToId.set(banner.name, banner.id)
    })

    // Banner ismi -> HomePageProductGroup ID mapping
    const bannerNameToGroupId = new Map<string, string>()
    banners.forEach((banner) => {
      const matchingGroup = groups.find((g) => g.name === banner.name)
      if (matchingGroup) {
        bannerNameToGroupId.set(banner.id, matchingGroup.id)
      }
    })

    // Ürün kodları -> ID mapping
    const productCodes = dataRows.map((row) => {
      const productCode = row["Ürün Kodu"] || row["Product Code"]
      return productCode?.toString().trim()
    }).filter(Boolean)

    // Debug: Ürün kodlarını logla
    console.log("Aranan ürün kodları:", productCodes.slice(0, 10), "... (toplam:", productCodes.length, ")")

    // Ürünleri getir (tüm sezonlardan - case-insensitive eşleştirme için tüm aktif ürünleri çek)
    // Önce exact match dene
    let products = await prisma.product.findMany({
      where: {
        code: { in: productCodes },
        status: "Aktif", // Sadece aktif ürünler
      },
      select: {
        id: true,
        code: true,
        seasonId: true,
      },
    })

    // Normalize edilmiş kod seti oluştur
    const normalizedProductCodes = new Set(productCodes.map(c => c.toLowerCase().trim()))
    const foundNormalizedCodes = new Set(products.map(p => p.code.toLowerCase().trim()))
    const missingNormalizedCodes = Array.from(normalizedProductCodes).filter(code => !foundNormalizedCodes.has(code))
    
    // Eğer eksik kodlar varsa, case-insensitive arama için tüm aktif ürünleri çek
    if (missingNormalizedCodes.length > 0) {
      console.log("Case-insensitive arama yapılıyor, eksik kod sayısı:", missingNormalizedCodes.length)
      
      try {
        // Tüm aktif ürünleri çek (case-insensitive arama için)
        const allActiveProducts = await prisma.product.findMany({
          where: {
            status: "Aktif",
          },
          select: {
            id: true,
            code: true,
            seasonId: true,
          },
        })
        
        // JavaScript'te case-insensitive eşleştirme yap
        const matchedProducts: Array<{ id: string; code: string; seasonId: string }> = []
        const existingIds = new Set(products.map(p => p.id))
        
        for (const searchCode of missingNormalizedCodes) {
          const matched = allActiveProducts.find(
            p => p.code.toLowerCase().trim() === searchCode
          )
          if (matched && !existingIds.has(matched.id)) {
            matchedProducts.push({
              id: matched.id,
              code: matched.code,
              seasonId: matched.seasonId,
            })
            existingIds.add(matched.id)
          }
        }
        
        products.push(...matchedProducts)
        console.log("Case-insensitive arama ile bulunan ürün sayısı:", matchedProducts.length)
      } catch (error: any) {
        console.error("Case-insensitive arama hatası:", error)
        // Hata durumunda devam et, mevcut ürünlerle devam et
      }
    }

    console.log("Bulunan ürün sayısı:", products.length)

    // Ürün kodunu normalize et (trim, lowercase) ve mapping oluştur
    const productCodeToId = new Map<string, string>()
    
    products.forEach((product) => {
      const normalizedCode = product.code.toLowerCase().trim()
      // Eğer aynı kod için birden fazla sezon varsa, ilkini al
      if (!productCodeToId.has(normalizedCode)) {
        productCodeToId.set(normalizedCode, product.id)
      }
      // Exact match için de ekle
      productCodeToId.set(product.code, product.id)
    })

    // Bulunamayan ürün kodlarını logla
    const notFoundCodes = productCodes.filter(code => {
      const normalized = code.toLowerCase().trim()
      return !productCodeToId.has(normalized) && !productCodeToId.has(code)
    })
    if (notFoundCodes.length > 0) {
      console.log("Bulunamayan ürün kodları:", notFoundCodes.slice(0, 10))
    }

    const errors: { row: number; message: string }[] = []
    const updates: Array<{ productId: string; bannerId: string; homepageProductGroupId: string; value: boolean; rowNumber: number }> = []

    // Her satırı işle (başlık satırı atlandı, satır numarası 2'den başlıyor)
    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i]
      const rowNumber = i + 2 // Excel satır numarası
      const productCode = (row["Ürün Kodu"] || row["Product Code"])?.toString().trim()

      if (!productCode) {
        errors.push({ row: rowNumber, message: "Ürün kodu bulunamadı" })
        continue
      }

      // Başlık satırını kontrol et (eğer "Ürün Kodu" değeri başlık satırı ise atla)
      if (productCode.toLowerCase() === "ürün kodu" || productCode.toLowerCase() === "product code") {
        continue
      }

      // Önce exact match dene, sonra normalized (lowercase) dene
      const normalizedCode = productCode.toLowerCase().trim()
      const productId = productCodeToId.get(productCode) || productCodeToId.get(normalizedCode)
      
      if (!productId) {
        errors.push({ row: rowNumber, message: `Ürün kodu bulunamadı: ${productCode}` })
        continue
      }

      // Her grup için kontrol et (Grup 1, Grup 2, Grup 3 formatını destekle)
      groups.forEach((group, index) => {
        const groupColumnName = `Grup ${index + 1}` // Excel'de "Grup 1", "Grup 2", "Grup 3" formatı
        // Sadece "Grup 1", "Grup 2", "Grup 3" formatını kontrol et
        const value = row[groupColumnName]
        // 0'dan farklı herhangi bir değer "included" olarak kabul edilir (1, 2, 3, "1", "2", "3", "X", "x", true)
        const numericValue = typeof value === 'number' ? value : parseFloat(value)
        const isIncluded = value === 1 || value === "1" || value === true || value === "X" || value === "x" || 
                          (numericValue > 0 && !isNaN(numericValue))
        
        // Banner ID'yi bul (grup ismi ile eşleştir)
        const matchingBanner = banners.find((b) => b.name === group.name)
        
        // Fallback kullanma - eğer banner yoksa hata ver
        // Çünkü fallback kullanılırsa tüm ürünler yanlış banner'a kaydedilir
        if (!matchingBanner) {
          errors.push({ 
            row: rowNumber, 
            message: `Grup için banner bulunamadı: ${group.name}. Lütfen admin panelinde "${group.name}" isimli bir Banner oluşturun.` 
          })
          // Banner olmadan kayıt oluşturulamaz, bu grubu atla (forEach içinde return kullan)
          return
        }
        
        // Banner bulundu, update ekle
        updates.push({
          productId,
          bannerId: matchingBanner.id,
          homepageProductGroupId: group.id,
          value: isIncluded,
          rowNumber, // Satır numarasını ekle
        })
      })
    }

    // Hatalı satırları filtrele ve hatasız satırları direkt kaydet
    const errorRowNumbers = new Set(errors.map(e => e.row))
    const validUpdates = updates.filter(update => !errorRowNumbers.has(update.rowNumber))

    console.log(`Excel yükleme özeti:`)
    console.log(`- Toplam satır: ${dataRows.length}`)
    console.log(`- Hatalı satır: ${errors.length}`)
    console.log(`- Toplam update: ${updates.length}`)
    console.log(`- Geçerli update: ${validUpdates.length}`)
    console.log(`- Create updates: ${validUpdates.filter(u => u.value).length}`)
    console.log(`- Delete updates: ${validUpdates.filter(u => !u.value).length}`)

    // Eğer geçerli güncelleme varsa, direkt kaydet
    if (validUpdates.length > 0) {
      // Banner ismi -> HomePageProductGroup ID mapping
      const bannerIdToGroupId = new Map<string, string>()
      banners.forEach((banner) => {
        const matchingGroup = groups.find((g) => g.name === banner.name)
        if (matchingGroup) {
          bannerIdToGroupId.set(banner.id, matchingGroup.id)
        }
      })

      let successCount = 0
      let errorCount = 0

      // Batch processing için güncellemeleri grupla
      const createUpdates: Array<{ bannerId: string; productId: string; homepageProductGroupId: string | null }> = []
      const deleteUpdates: Array<{ bannerId: string; productId: string }> = []
      
      for (const update of validUpdates) {
        const { productId, bannerId, homepageProductGroupId, value } = update
        
        // bannerId null veya undefined ise atla
        if (!bannerId) {
          console.warn(`Banner ID yok, update atlanıyor: productId=${productId}, homepageProductGroupId=${homepageProductGroupId}`)
          continue
        }
        
        const groupId = homepageProductGroupId || bannerIdToGroupId.get(bannerId) || null
        
        if (value) {
          createUpdates.push({ bannerId, productId, homepageProductGroupId: groupId })
        } else {
          deleteUpdates.push({ bannerId, productId })
        }
      }
      
      console.log(`Güncelleme grupları:`)
      console.log(`- Create updates: ${createUpdates.length}`)
      console.log(`- Delete updates: ${deleteUpdates.length}`)
      
      // Toplu silme işlemi (OR condition ile tek sorguda)
      if (deleteUpdates.length > 0) {
        // Batch'ler halinde toplu silme (her batch'te 500 kayıt)
        const deleteBatchSize = 500
        for (let i = 0; i < deleteUpdates.length; i += deleteBatchSize) {
          const batch = deleteUpdates.slice(i, i + deleteBatchSize)
          try {
            await prisma.bannerProduct.deleteMany({
              where: {
                OR: batch.map(del => ({
                  bannerId: del.bannerId,
                  productId: del.productId,
                })),
              },
            })
            successCount += batch.length
          } catch (error: any) {
            console.error("Toplu silme hatası:", error)
            errorCount += batch.length
          }
        }
      }
      
      // Toplu ekleme/güncelleme işlemi (raw SQL ile INSERT ... ON CONFLICT)
      if (createUpdates.length > 0) {
        const upsertBatchSize = 500
        for (let i = 0; i < createUpdates.length; i += upsertBatchSize) {
          const batch = createUpdates.slice(i, i + upsertBatchSize)
          
          try {
            // PostgreSQL INSERT ... ON CONFLICT kullanarak toplu upsert
            // Parametreli sorgu oluştur - her batch için parametreler 1'den başlamalı
            const placeholders: string[] = []
            const values: any[] = []
            
            batch.forEach((update, idx) => {
              // Her satır için 3 parametre: bannerId, productId, homepageProductGroupId
              const paramStart = idx * 3 + 1
              placeholders.push(`($${paramStart}, $${paramStart + 1}, $${paramStart + 2})`)
              values.push(update.bannerId, update.productId, update.homepageProductGroupId || null)
            })
            
            const sql = `
              INSERT INTO banner_products ("bannerId", "productId", "homepageProductGroupId")
              VALUES ${placeholders.join(', ')}
              ON CONFLICT ("bannerId", "productId")
              DO UPDATE SET "homepageProductGroupId" = EXCLUDED."homepageProductGroupId"
            `
            
            console.log(`SQL sorgusu hazırlanıyor: ${batch.length} kayıt, ${values.length} parametre`)
            const result = await prisma.$executeRawUnsafe(sql, ...values)
            console.log(`SQL sonucu (affected rows):`, result)
            
            // Veritabanında gerçekten kaydedilip kaydedilmediğini kontrol et
            if (batch.length > 0) {
              const verifyCount = await prisma.bannerProduct.count({
                where: {
                  bannerId: batch[0].bannerId,
                  productId: batch[0].productId,
                },
              })
              console.log(`Doğrulama: İlk kayıt veritabanında var mı?`, verifyCount > 0 ? "EVET" : "HAYIR")
              if (verifyCount === 0) {
                console.error(`UYARI: SQL sorgusu başarılı göründü ama kayıt veritabanında yok!`)
                console.error(`İlk kayıt detayları:`, batch[0])
              }
            }
            
            successCount += batch.length
            console.log(`Batch ${Math.floor(i / upsertBatchSize) + 1}: ${batch.length} kayıt başarıyla eklendi/güncellendi`)
          } catch (error: any) {
            console.error("Toplu upsert hatası:", error)
            console.error("Hata detayları:", {
              message: error.message,
              code: error.code,
              batchSize: batch.length,
              firstUpdate: batch[0],
              stack: error.stack,
            })
            errorCount += batch.length
          }
        }
      }

      console.log(`Final özet:`)
      console.log(`- Success count: ${successCount}`)
      console.log(`- Error count: ${errorCount}`)
      console.log(`- Total rows: ${dataRows.length}`)
      console.log(`- Processed rows: ${validUpdates.length}`)
      
      return NextResponse.json({
        errors: errors.length > 0 ? errors : [],
        success: true,
        successCount,
        errorCount,
        totalRows: dataRows.length,
        processedRows: validUpdates.length,
      })
    }

    // Eğer hiç geçerli güncelleme yoksa, sadece hataları döndür
    return NextResponse.json({
      errors,
      success: false,
      successCount: 0,
      errorCount: errors.length,
    })
  } catch (error: any) {
    console.error("Excel yükleme hatası:", error)
    console.error("Hata detayları:", {
      message: error.message,
      stack: error.stack,
      name: error.name,
    })
    return NextResponse.json(
      { 
        error: "Internal server error",
        details: process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 }
    )
  }
}

// PUT: Önizleme onaylandıktan sonra toplu güncelleme yap
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { updates } = body

    if (!updates || !Array.isArray(updates)) {
      return NextResponse.json(
        { error: "Updates array gerekli" },
        { status: 400 }
      )
    }

    let successCount = 0
    let errorCount = 0

    // Banner ismi -> HomePageProductGroup ID mapping (tekrar getir)
    const bannersForUpdate = await prisma.banner.findMany({
      where: { isActive: true },
    })
    const groupsForUpdate = await prisma.homePageProductGroup.findMany({
      where: { isActive: true },
    })
    const bannerIdToGroupId = new Map<string, string>()
    bannersForUpdate.forEach((banner) => {
      const matchingGroup = groupsForUpdate.find((g) => g.name === banner.name)
      if (matchingGroup) {
        bannerIdToGroupId.set(banner.id, matchingGroup.id)
      }
    })

    // Batch processing için güncellemeleri grupla
    const createUpdates: Array<{ bannerId: string; productId: string; homepageProductGroupId: string | null }> = []
    const deleteUpdates: Array<{ bannerId: string; productId: string }> = []
    
    for (const update of updates) {
      const { productId, bannerId, homepageProductGroupId, value } = update
      const groupId = homepageProductGroupId || bannerIdToGroupId.get(bannerId) || null
      
      if (value) {
        createUpdates.push({ bannerId, productId, homepageProductGroupId: groupId })
      } else {
        deleteUpdates.push({ bannerId, productId })
      }
    }
    
    // Toplu silme işlemi (OR condition ile tek sorguda)
    if (deleteUpdates.length > 0) {
      // Batch'ler halinde toplu silme (her batch'te 500 kayıt)
      const deleteBatchSize = 500
      for (let i = 0; i < deleteUpdates.length; i += deleteBatchSize) {
        const batch = deleteUpdates.slice(i, i + deleteBatchSize)
        try {
          await prisma.bannerProduct.deleteMany({
            where: {
              OR: batch.map(del => ({
                bannerId: del.bannerId,
                productId: del.productId,
              })),
            },
          })
          successCount += batch.length
        } catch (error: any) {
          console.error("Toplu silme hatası:", error)
          errorCount += batch.length
        }
      }
    }
    
    // Toplu ekleme/güncelleme işlemi (raw SQL ile INSERT ... ON CONFLICT)
    if (createUpdates.length > 0) {
      const upsertBatchSize = 500
      for (let i = 0; i < createUpdates.length; i += upsertBatchSize) {
        const batch = createUpdates.slice(i, i + upsertBatchSize)
        
        try {
          // Raw SQL ile toplu upsert
          await prisma.$executeRaw`
            INSERT INTO banner_products ("bannerId", "productId", "homepageProductGroupId")
            VALUES ${Prisma.join(
              batch.map(update => 
                Prisma.sql`(${update.bannerId}, ${update.productId}, ${update.homepageProductGroupId || Prisma.sql`NULL`})`
              ),
              Prisma.sql`, `
            )}
            ON CONFLICT ("bannerId", "productId")
            DO UPDATE SET "homepageProductGroupId" = EXCLUDED."homepageProductGroupId"
          `
          successCount += batch.length
        } catch (error: any) {
          console.error("Toplu upsert hatası:", error)
          errorCount += batch.length
        }
      }
    }

    return NextResponse.json({
      success: true,
      successCount,
      errorCount,
    })
  } catch (error: any) {
    console.error("Toplu güncelleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
