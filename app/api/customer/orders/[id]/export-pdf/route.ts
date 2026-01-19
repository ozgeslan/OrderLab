import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/orders/[id]/export-pdf - Sipariş föyünü PDF olarak indir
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

    // HTML olarak PDF oluştur
    const now = new Date()
    const dateStr = now.toLocaleDateString("tr-TR")
    const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })

    const itemsHtml = order.items.map((item) => {
      const price = item.product.productPrices?.[0]
      const unitPrice = price?.bafPrice || price?.psfPrice || 0
      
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

      return `
        <tr>
          <td>${item.product.code}</td>
          <td>${item.product.name}</td>
          <td>${item.product.productCategory || "-"}</td>
          <td>${item.product.division || "-"}</td>
          <td>${item.product.gender || "-"}</td>
          <td>${item.location?.locationName || item.location?.locationCode || "-"}</td>
          <td>${assortmentType}</td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">${totalItemQuantity}</td>
          <td class="text-right">€${parseFloat(unitPrice.toString()).toFixed(2)}</td>
          <td class="text-right">€${parseFloat(item.totalPrice.toString()).toFixed(2)}</td>
        </tr>
      `
    }).join("")

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Sipariş Föyü - ${dateStr}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 10px; padding: 20px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 10px; }
    .logo { font-size: 24px; font-weight: bold; }
    .info { text-align: right; }
    h1 { font-size: 18px; margin-bottom: 20px; }
    .order-info { margin-bottom: 20px; }
    .order-info table { width: 100%; border-collapse: collapse; }
    .order-info td { padding: 4px 8px; border: 1px solid #ddd; }
    .order-info td:first-child { font-weight: bold; background-color: #f5f5f5; width: 150px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th, td { border: 1px solid #ddd; padding: 6px; text-align: left; }
    th { background-color: #f5f5f5; font-weight: bold; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .summary { margin-top: 30px; }
    .summary h2 { font-size: 14px; margin-bottom: 10px; }
    .total-row { background-color: #f0f0f0; font-weight: bold; }
    .footer { margin-top: 30px; text-align: center; font-size: 9px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">ASICS</div>
    <div class="info">
      <p><strong>Sezon:</strong> ${order.season.name}</p>
      <p><strong>Tarih:</strong> ${dateStr} ${timeStr}</p>
    </div>
  </div>

  <h1>Sipariş Föyü</h1>

  <div class="order-info">
    <table>
      <tr>
        <td>Sipariş No</td>
        <td>${order.id}</td>
      </tr>
      <tr>
        <td>Cari</td>
        <td>${order.customer.mainCustomerName}</td>
      </tr>
      <tr>
        <td>Lokasyon</td>
        <td>${order.customer.locationName || order.customer.locationCode || "-"}</td>
      </tr>
      <tr>
        <td>Ödeme Şekli</td>
        <td>${order.customer.paymentMethod || "-"}</td>
      </tr>
      <tr>
        <td>Vade</td>
        <td>${order.customer.paymentTerms || "-"}</td>
      </tr>
      <tr>
        <td>Durum</td>
        <td>${order.status}</td>
      </tr>
      ${order.description ? `
      <tr>
        <td>Açıklama</td>
        <td>${order.description}</td>
      </tr>
      ` : ""}
    </table>
  </div>

  <table>
    <thead>
      <tr>
        <th>Ürün Kodu</th>
        <th>Ürün Adı</th>
        <th>Kategori</th>
        <th>Division</th>
        <th>Cinsiyet</th>
        <th>Lokasyon</th>
        <th>Asorti</th>
        <th class="text-right">Asorti Katı</th>
        <th class="text-right">Toplam Adet</th>
        <th class="text-right">Birim Fiyat</th>
        <th class="text-right">Toplam Fiyat</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
      <tr class="total-row">
        <td colspan="8">TOPLAM</td>
        <td class="text-right">${order.totalQuantity}</td>
        <td colspan="1"></td>
        <td class="text-right">€${parseFloat(order.totalAmount.toString()).toFixed(2)}</td>
      </tr>
    </tbody>
  </table>

  <div class="footer">
    <p>Bu belge ${dateStr} tarihinde ${timeStr} saatinde oluşturulmuştur.</p>
  </div>
</body>
</html>
    `

    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="siparis_foyu_${now.toISOString().slice(0, 10)}.html"`,
      },
    })
  } catch (error: any) {
    console.error("PDF export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
