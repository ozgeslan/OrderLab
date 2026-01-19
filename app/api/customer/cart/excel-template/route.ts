import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

// GET /api/customer/cart/excel-template - Sipariş şablonu Excel indir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    // Kullanıcının erişebildiği ürünleri al (segment bazlı)
    // Önce kullanıcının müşteri bilgilerini al
    const userCustomers = await prisma.userCustomer.findMany({
      where: { userId: session.user.id },
      include: {
        customer: {
          include: {
            customerSegments: {
              include: {
                segment: true,
              },
            },
          },
        },
      },
    })

    // Kullanıcının segmentlerini topla
    const userSegmentIds = new Set<string>()
    const locations: { code: string; name: string }[] = []

    for (const uc of userCustomers) {
      // Lokasyonları topla
      if (uc.customer.locationCode) {
        locations.push({
          code: uc.customer.locationCode,
          name: uc.customer.locationName || uc.customer.locationCode,
        })
      }
      // Segment ID'lerini topla
      for (const cs of uc.customer.customerSegments) {
        userSegmentIds.add(cs.segmentId)
      }
    }

    // Bu segmentlere ait ürünleri al
    const productSegments = await prisma.productSegment.findMany({
      where: {
        segmentId: { in: Array.from(userSegmentIds) },
        seasonId: session.seasonId,
      },
      include: {
        product: {
          include: {
            productPrices: {
              where: { seasonId: session.seasonId },
            },
          },
        },
      },
    })

    // Unique ürünleri al
    const uniqueProducts = new Map<string, any>()
    for (const ps of productSegments) {
      if (!uniqueProducts.has(ps.product.id)) {
        uniqueProducts.set(ps.product.id, ps.product)
      }
    }

    // Her ürün için aralık bilgisini al
    const products = Array.from(uniqueProducts.values())
    const productRanges = await prisma.productRange.findMany({
      where: {
        productId: { in: products.map((p) => p.id) },
        seasonId: session.seasonId,
      },
      include: {
        range: {
          include: {
            items: true,
          },
        },
      },
    })

    const productRangeMap = new Map<string, any>()
    for (const pr of productRanges) {
      productRangeMap.set(pr.productId, pr.range)
    }

    // Tüm olası bedenleri topla
    const allSizes = new Set<string>()
    for (const pr of productRanges) {
      for (const item of pr.range.items) {
        allSizes.add(item.sizeUS)
      }
    }
    const sortedSizes = Array.from(allSizes).sort()

    // Excel verisini oluştur
    const excelData: any[] = []

    for (const product of products) {
      // ProductPrice'tan BAF ve PSF fiyatlarını bul (currency'ye göre)
      const prices = product.productPrices || []
      const bafPriceRecord = prices.find((p: any) => p.currency === "BAF" || p.currency === "BAF Euro" || p.currency === "BAF Dolar")
      const psfPriceRecord = prices.find((p: any) => p.currency === "PSF" || p.currency === "PSF Euro" || p.currency === "PSF Dolar" || p.currency === "PSF TRY")
      
      const bafPrice = bafPriceRecord ? parseFloat(bafPriceRecord.price.toString()) : 0
      const psfPrice = psfPriceRecord ? parseFloat(psfPriceRecord.price.toString()) : 0
      
      const range = productRangeMap.get(product.id)
      const rangeItems = range?.items || []
      const rangeSizes = new Set(rangeItems.map((item: any) => item.sizeUS))

      // Her lokasyon için bir satır
      for (const loc of locations) {
        const row: any = {
          "Ürün Kodu": product.code,
          "Ürün Adı": product.name,
          "Product Category": product.productCategory || "",
          "Gender": product.gender || "",
          "Product Vertical": product.productVertical || "",
          "Lokasyon Kodu": loc.code,
          "Lokasyon Adı": loc.name,
          "Asorti Seçimi": "Kendin Yarat",
          "BAF €": bafPrice,
          "PSF €": psfPrice,
        }

        // Her beden için sütun ekle
        for (const size of sortedSizes) {
          // Eğer ürünün aralığında bu beden varsa boş bırak (kullanıcı dolduracak)
          // Yoksa X koy (sipariş yazılamaz)
          row[size] = rangeSizes.has(size) ? "" : "X"
        }

        excelData.push(row)
      }
    }

    // Eğer veri yoksa boş şablon oluştur
    if (excelData.length === 0) {
      const emptyRow: any = {
        "Ürün Kodu": "",
        "Ürün Adı": "",
        "Product Category": "",
        "Gender": "",
        "Product Vertical": "",
        "Lokasyon Kodu": "",
        "Lokasyon Adı": "",
        "Asorti Seçimi": "Kendin Yarat",
        "BAF €": 0,
        "PSF €": 0,
        // Asorti Katı sütunu kaldırıldı - analiz gereği ignore edilecek
      }
      // Örnek bedenler ekle
      const sampleSizes = ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46"]
      for (const size of sampleSizes) {
        emptyRow[size] = ""
      }
      excelData.push(emptyRow)
    }

    // Excel oluştur
    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sipariş Şablonu")

    // Excel buffer'a çevir
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="siparis_sablonu.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Excel şablon indirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
