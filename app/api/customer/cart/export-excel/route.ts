import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

// GET /api/customer/cart/export-excel - Sepeti Excel olarak indir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    // Sepeti getir
    const cart = await prisma.cart.findUnique({
      where: {
        userId_seasonId: {
          userId: session.user.id,
          seasonId: session.seasonId,
        },
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                productPrices: {
                  where: { seasonId: session.seasonId },
                },
              },
            },
            assortment: {
              include: { items: true },
            },
            userAssortment: {
              include: { items: true },
            },
            location: true,
          },
        },
      },
    })

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: "Sepet boş" }, { status: 400 })
    }

    // Tüm bedenleri topla
    const allSizes = new Set<string>()
    for (const item of cart.items) {
      const assortmentItems = item.assortment?.items || item.userAssortment?.items || []
      for (const ai of assortmentItems) {
        allSizes.add(ai.sizeUS)
      }
    }
    const sortedSizes = Array.from(allSizes).sort()

    // Excel verisini oluştur
    const excelData: any[] = []

    for (const item of cart.items) {
      const price = item.product.productPrices?.[0]
      const assortmentItems = item.assortment?.items || item.userAssortment?.items || []
      const assortmentType = item.assortment ? "Önerilen Asorti" : item.userAssortment ? "Kendin Yarat" : ""
      
      // Asorti miktarları
      const sizeQuantities: Record<string, number> = {}
      let totalQuantity = 0
      for (const ai of assortmentItems) {
        sizeQuantities[ai.sizeUS] = ai.quantity * item.quantity
        totalQuantity += ai.quantity * item.quantity
      }

      const row: any = {
        "Ürün Kodu": item.product.code,
        "Ürün Adı": item.product.name,
        "Product Category": item.product.productCategory || "",
        "Gender": item.product.gender || "",
        "Product Vertical": item.product.productVertical || "",
        "Lokasyon Kodu": item.location?.locationCode || "",
        "Lokasyon Adı": item.location?.locationName || "",
        "Asorti Seçimi": assortmentType,
        "Asorti Katı": item.quantity,
        "Toplam Adet": totalQuantity,
        "BAF €": price?.bafPrice || 0,
        "PSF €": price?.psfPrice || 0,
        "BAF Toplam €": (price?.bafPrice || 0) * totalQuantity,
        "PSF Toplam €": (price?.psfPrice || 0) * totalQuantity,
      }

      // Beden miktarlarını ekle
      for (const size of sortedSizes) {
        row[size] = sizeQuantities[size] || ""
      }

      excelData.push(row)
    }

    // Özet satırı ekle
    const summaryRow: any = {
      "Ürün Kodu": "",
      "Ürün Adı": "TOPLAM",
      "Product Category": "",
      "Gender": "",
      "Product Vertical": "",
      "Lokasyon Kodu": "",
      "Lokasyon Adı": "",
      "Asorti Seçimi": "",
      "Asorti Katı": "",
      "Toplam Adet": excelData.reduce((sum, row) => sum + (row["Toplam Adet"] || 0), 0),
      "BAF €": "",
      "PSF €": "",
      "BAF Toplam €": excelData.reduce((sum, row) => sum + (row["BAF Toplam €"] || 0), 0),
      "PSF Toplam €": excelData.reduce((sum, row) => sum + (row["PSF Toplam €"] || 0), 0),
    }

    // Beden toplamlarını hesapla
    for (const size of sortedSizes) {
      summaryRow[size] = excelData.reduce((sum, row) => sum + (row[size] || 0), 0)
    }

    excelData.push(summaryRow)

    // Excel oluştur
    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sepet")

    // Excel buffer'a çevir
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    const now = new Date().toISOString().slice(0, 10)
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="sepet_${now}.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Excel export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
