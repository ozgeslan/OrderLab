import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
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
          rowObj[header] = row[index] || ""
        }
      })
      return rowObj
    })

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

    const products = await prisma.product.findMany({
      where: {
        code: { in: productCodes },
      },
      select: {
        id: true,
        code: true,
      },
    })

    const productCodeToId = new Map<string, string>()
    products.forEach((product) => {
      productCodeToId.set(product.code, product.id)
    })

    const errors: { row: number; message: string }[] = []
    const updates: { productId: string; bannerId: string; value: boolean }[] = []

    // Her satırı işle (başlık satırı atlandı, satır numarası 2'den başlıyor)
    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i]
      const productCode = (row["Ürün Kodu"] || row["Product Code"])?.toString().trim()

      if (!productCode) {
        errors.push({ row: i + 2, message: "Ürün kodu bulunamadı" })
        continue
      }

      // Başlık satırını kontrol et (eğer "Ürün Kodu" değeri başlık satırı ise atla)
      if (productCode.toLowerCase() === "ürün kodu" || productCode.toLowerCase() === "product code") {
        continue
      }

      const productId = productCodeToId.get(productCode)
      if (!productId) {
        errors.push({ row: i + 2, message: `Ürün kodu bulunamadı: ${productCode}` })
        continue
      }

      // Her banner için kontrol et
      banners.forEach((banner) => {
        const value = row[banner.name]
        const isIncluded = value === 1 || value === "1" || value === true || value === "X" || value === "x"

        updates.push({
          productId,
          bannerId: banner.id,
          homepageProductGroupId: bannerNameToGroupId.get(banner.id) || null,
          value: isIncluded,
        })
      })
    }

    // Eğer hata varsa sadece hataları döndür
    if (errors.length > 0) {
      return NextResponse.json({
        errors,
        preview: null,
      })
    }

    // Önizleme için güncellemeleri döndür
    return NextResponse.json({
      errors: [],
      preview: {
        totalRows: dataRows.length,
        totalUpdates: updates.length,
        updates: updates.slice(0, 10), // İlk 10 güncelleme önizleme için
      },
    })
  } catch (error: any) {
    console.error("Excel yükleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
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

    // Her güncelleme için işlem yap
    for (const update of updates) {
      const { productId, bannerId, homepageProductGroupId, value } = update

      try {
        if (value) {
          // Banner'a ürün ekle
          const groupId = homepageProductGroupId || bannerIdToGroupId.get(bannerId) || null
          await prisma.bannerProduct.upsert({
            where: {
              bannerId_productId: {
                bannerId,
                productId,
              },
            },
            create: {
              bannerId,
              productId,
              homepageProductGroupId: groupId,
            },
            update: {
              homepageProductGroupId: groupId,
            },
          })
        } else {
          // Banner'dan ürünü çıkar
          await prisma.bannerProduct.deleteMany({
            where: {
              bannerId,
              productId,
            },
          })
        }
        successCount++
      } catch (error: any) {
        console.error("Güncelleme hatası:", error)
        errorCount++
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
