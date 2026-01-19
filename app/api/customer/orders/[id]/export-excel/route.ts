import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

// GET /api/customer/orders/[id]/export-excel - Sipariş föyünü Excel olarak indir
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        season: true,
        customer: true,
        items: {
          include: {
            product: true,
            location: {
              select: {
                locationCode: true,
                locationName: true,
              },
            },
            assortment: {
              include: {
                items: true,
              },
            },
            userAssortment: {
              include: {
                items: true,
              },
            },
          },
        },
      },
    })

    if (!order) {
      return NextResponse.json({ error: "Sipariş bulunamadı" }, { status: 404 })
    }

    // Kullanıcı kontrolü
    if (session.user.role === "customer" && order.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Excel verisini oluştur
    const excelData: any[] = []

    // Sipariş başlık bilgileri
    excelData.push({
      "Sipariş No": order.id,
      "Sezon": order.season.name,
      "Cari": order.customer.mainCustomerName,
      "Lokasyon": order.customer.locationName || order.customer.locationCode || "",
      "Tarih": new Date(order.createdAt).toLocaleDateString("tr-TR"),
      "Durum": order.status,
      "Toplam Adet": order.totalQuantity,
      "Toplam Tutar": `€${parseFloat(order.totalAmount.toString()).toFixed(2)}`,
    })

    excelData.push({}) // Boş satır

    // Sipariş öğeleri
    excelData.push({
      "Ürün Kodu": "ÜRÜN KODU",
      "Ürün Adı": "ÜRÜN ADI",
      "Kategori": "KATEGORİ",
      "Division": "DIVISION",
      "Cinsiyet": "CİNSİYET",
      "Lokasyon": "LOKASYON",
      "Asorti": "ASORTİ",
      "Asorti Katı": "ASORTİ KATI",
      "Toplam Adet": "TOPLAM ADET",
      "Birim Fiyat": "BİRİM FİYAT",
      "Toplam Fiyat": "TOPLAM FİYAT",
    })

    for (const item of order.items) {
      const price = item.product.productPrices?.[0]
      const unitPrice = price?.bafPrice || price?.psfPrice || 0
      
      // Asorti miktarını hesapla
      let totalItemQuantity = 0
      if (item.assortment?.items) {
        totalItemQuantity = item.assortment.items.reduce(
          (sum, ai) => sum + ai.quantity * item.quantity,
          0
        )
      } else if (item.userAssortment?.items) {
        totalItemQuantity = item.userAssortment.items.reduce(
          (sum, uai) => sum + uai.quantity * item.quantity,
          0
        )
      } else {
        totalItemQuantity = item.quantity
      }

      const assortmentType = item.assortment
        ? "Önerilen Asorti"
        : item.userAssortment
          ? "Kendin Yarat"
          : "-"

      excelData.push({
        "Ürün Kodu": item.product.code,
        "Ürün Adı": item.product.name,
        "Kategori": item.product.productCategory || "",
        "Division": item.product.division || "",
        "Cinsiyet": item.product.gender || "",
        "Lokasyon": item.location?.locationName || item.location?.locationCode || "",
        "Asorti": assortmentType,
        "Asorti Katı": item.quantity,
        "Toplam Adet": totalItemQuantity,
        "Birim Fiyat": `€${parseFloat(unitPrice.toString()).toFixed(2)}`,
        "Toplam Fiyat": `€${parseFloat(item.totalPrice.toString()).toFixed(2)}`,
      })
    }

    // Özet satırı
    excelData.push({})
    excelData.push({
      "Ürün Kodu": "",
      "Ürün Adı": "TOPLAM",
      "Kategori": "",
      "Division": "",
      "Cinsiyet": "",
      "Lokasyon": "",
      "Asorti": "",
      "Asorti Katı": "",
      "Toplam Adet": order.totalQuantity,
      "Birim Fiyat": "",
      "Toplam Fiyat": `€${parseFloat(order.totalAmount.toString()).toFixed(2)}`,
    })

    // Excel oluştur
    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sipariş Föyü")

    // Excel buffer'a çevir
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Response döndür
    const now = new Date().toISOString().slice(0, 10)
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="siparis_foyu_${now}.xlsx"`,
      },
    })
  } catch (error: any) {
    console.error("Excel export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
