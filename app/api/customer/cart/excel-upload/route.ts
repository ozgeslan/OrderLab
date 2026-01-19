import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

interface ValidationResult {
  row: number
  productCode: string
  locationCode: string
  isValid: boolean
  error?: string
  invalidColumns?: string[] // Format dışı sütunlar
  data?: {
    productId: string
    locationId: string
    quantities: Record<string, number>
    totalQuantity: number
  }
}

// POST /api/customer/cart/excel-upload - Excel ile sepet yükle
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File
    const action = formData.get("action") as string // "validate" veya "save"

    if (!file) {
      return NextResponse.json({ error: "Dosya gerekli" }, { status: 400 })
    }

    // Excel'i oku
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const workbook = XLSX.read(buffer, { type: "buffer" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[]

    if (jsonData.length === 0) {
      return NextResponse.json({ error: "Excel dosyası boş" }, { status: 400 })
    }

    // Ürünleri ve lokasyonları önceden yükle
    const products = await prisma.product.findMany({
      where: { seasonId: session.seasonId },
      include: {
        productPrices: {
          where: { seasonId: session.seasonId },
        },
      },
    })
    const productMap = new Map<string, any>()
    for (const p of products) {
      productMap.set(p.code.toLowerCase(), p)
    }

    // Kullanıcının lokasyonlarını al
    const userCustomers = await prisma.userCustomer.findMany({
      where: { userId: session.user.id },
      include: { customer: true },
    })
    const locationMap = new Map<string, any>()
    for (const uc of userCustomers) {
      if (uc.customer.locationCode) {
        locationMap.set(uc.customer.locationCode.toLowerCase(), uc.customer)
      }
    }

    // Ürün aralıklarını al
    const productRanges = await prisma.productRange.findMany({
      where: {
        productId: { in: products.map((p) => p.id) },
        seasonId: session.seasonId,
      },
      include: {
        range: {
          include: { items: true },
        },
      },
    })
    const rangeMap = new Map<string, Set<string>>()
    for (const pr of productRanges) {
      const sizes = new Set(pr.range.items.map((item) => item.sizeUS))
      rangeMap.set(pr.productId, sizes)
    }

    // Asortileri al (minimum asorti miktarı için)
    const assortments = await prisma.assortment.findMany({
      include: { items: true },
    })
    const assortmentMap = new Map<string, number>()
    for (const a of assortments) {
      const total = a.items.reduce((sum, item) => sum + item.quantity, 0)
      assortmentMap.set(a.code.toLowerCase(), total)
    }

    // Beklenen sütunlar
    const expectedColumns = new Set([
      "Ürün Kodu",
      "Ürün Adı",
      "Product Category",
      "Gender",
      "Product Vertical",
      "Lokasyon Kodu",
      "Lokasyon Adı",
      "Asorti Seçimi",
      "BAF €",
      "PSF €",
    ])
    
    // Format dışı sütunları tespit et (ilk satırdan)
    const allColumns = Object.keys(jsonData[0] || {})
    const invalidColumns = allColumns.filter(
      (col) => !expectedColumns.has(col) && !col.match(/^\d+$|^[A-Z]+$/) // Beden sütunları sayı veya harf olabilir
    )

    // Her satırı validate et
    const validationResults: ValidationResult[] = []
    const sizeColumns = allColumns.filter(
      (key) =>
        !expectedColumns.has(key) && !invalidColumns.includes(key) // Beden sütunları
    )

    for (let i = 0; i < jsonData.length; i++) {
      const row = jsonData[i]
      const result: ValidationResult = {
        row: i + 2, // Excel'de 1-indexed ve başlık satırı var
        productCode: row["Ürün Kodu"] || "",
        locationCode: row["Lokasyon Kodu"] || "",
        isValid: true,
        invalidColumns: invalidColumns.length > 0 ? invalidColumns : undefined,
      }

      // Format dışı sütun kontrolü
      if (invalidColumns.length > 0) {
        result.isValid = false
        result.error = `Format dışı sütunlar: ${invalidColumns.join(", ")}`
        validationResults.push(result)
        continue
      }

      // Asorti Seçimi kontrolü - "Kendin Yarat" dışındaysa ignore et
      const assortmentSelection = (row["Asorti Seçimi"] || "").toString().trim()
      if (assortmentSelection && assortmentSelection.toLowerCase() !== "kendin yarat") {
        // Ignore et, "Kendin Yarat" olarak işle (hata verme, sadece ignore et)
      }

      // Asorti Katı kontrolü - varsa ignore et (zaten kullanılmıyor)

      // Ürün kontrolü
      const product = productMap.get((row["Ürün Kodu"] || "").toLowerCase())
      if (!product) {
        result.isValid = false
        result.error = "Ürün bulunamadı"
        validationResults.push(result)
        continue
      }

      // Lokasyon kontrolü
      const location = locationMap.get((row["Lokasyon Kodu"] || "").toLowerCase())
      if (!location) {
        result.isValid = false
        result.error = "Lokasyon bulunamadı veya yetkisiz"
        validationResults.push(result)
        continue
      }

      // Aralık kontrolü
      const productRangeSizes = rangeMap.get(product.id) || new Set()
      if (productRangeSizes.size === 0) {
        result.isValid = false
        result.error = "Ürün için aralık tanımlı değil"
        validationResults.push(result)
        continue
      }

      // Beden miktarlarını kontrol et
      const quantities: Record<string, number> = {}
      let totalQuantity = 0
      let hasInvalidSize = false

      for (const size of sizeColumns) {
        const value = row[size]
        if (value === "X" || value === "" || value === undefined || value === null) {
          continue
        }

        const qty = parseInt(value, 10)
        if (isNaN(qty) || qty < 0) {
          result.isValid = false
          result.error = `Geçersiz miktar: ${size}=${value}`
          hasInvalidSize = true
          break
        }

        // Beden aralıkta var mı kontrol et
        if (!productRangeSizes.has(size)) {
          result.isValid = false
          result.error = `Beden "${size}" bu ürünün aralığında yok`
          hasInvalidSize = true
          break
        }

        if (qty > 0) {
          quantities[size] = qty
          totalQuantity += qty
        }
      }

      if (hasInvalidSize) {
        validationResults.push(result)
        continue
      }

      // Minimum asorti miktarı kontrolü (Kendin Yarat için)
      const recommendedAssortment = product.recommendedAssortment
      if (recommendedAssortment && totalQuantity > 0) {
        const minQuantity = assortmentMap.get(recommendedAssortment.toLowerCase()) || 0
        if (minQuantity > 0 && totalQuantity < minQuantity) {
          result.isValid = false
          result.error = `Toplam miktar (${totalQuantity}) minimum asorti miktarından (${minQuantity}) az`
          validationResults.push(result)
          continue
        }
      }

      result.data = {
        productId: product.id,
        locationId: location.id,
        quantities,
        totalQuantity,
      }

      validationResults.push(result)
    }

    // Sadece validation istendiyse sonuçları döndür
    if (action === "validate") {
      const validCount = validationResults.filter((r) => r.isValid).length
      const invalidCount = validationResults.filter((r) => !r.isValid).length
      
      // Format dışı sütunları topla (tüm hatalı satırlardan)
      const allInvalidColumns = new Set<string>()
      validationResults.forEach((r) => {
        if (r.invalidColumns) {
          r.invalidColumns.forEach((col) => allInvalidColumns.add(col))
        }
      })

      return NextResponse.json({
        results: validationResults,
        summary: {
          total: validationResults.length,
          valid: validCount,
          invalid: invalidCount,
        },
        invalidColumns: Array.from(allInvalidColumns), // Format dışı sütunlar
      })
    }

    // Kaydetme işlemi
    if (action === "save") {
      // Sepeti bul veya oluştur
      let cart = await prisma.cart.findUnique({
        where: {
          userId_seasonId: {
            userId: session.user.id,
            seasonId: session.seasonId,
          },
        },
      })

      if (!cart) {
        cart = await prisma.cart.create({
          data: {
            userId: session.user.id,
            seasonId: session.seasonId,
          },
        })
      }

      // Geçerli satırları sepete ekle
      const validResults = validationResults.filter((r) => r.isValid && r.data)
      let addedCount = 0

      for (const result of validResults) {
        if (!result.data || result.data.totalQuantity === 0) continue

        // User assortment oluştur
        const userAssortment = await prisma.userAssortment.create({
          data: {
            userId: session.user.id,
            name: `Excel Import - ${result.productCode}`,
            sizeDistribution: JSON.stringify(result.data.quantities),
            items: {
              create: Object.entries(result.data.quantities).map(([sizeUS, quantity]) => ({
                sizeUS,
                quantity,
              })),
            },
          },
        })

        // Sepete ekle
        await prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId: result.data.productId,
            locationId: result.data.locationId,
            userAssortmentId: userAssortment.id,
            quantity: 1,
            addedBy: "user",
          },
        })

        addedCount++
      }

      const invalidCount = validationResults.filter((r) => !r.isValid).length

      return NextResponse.json({
        success: true,
        message: `${addedCount} ürün sepete eklendi${invalidCount > 0 ? `, ${invalidCount} satır hatalı` : ""}`,
        results: validationResults,
        summary: {
          total: validationResults.length,
          added: addedCount,
          skipped: invalidCount,
        },
      })
    }

    return NextResponse.json({ error: "Geçersiz action" }, { status: 400 })
  } catch (error: any) {
    console.error("Excel yükleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
