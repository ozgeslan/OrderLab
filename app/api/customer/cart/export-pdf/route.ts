import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/cart/export-pdf - Sepeti PDF olarak indir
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

    // Sezon bilgisi
    const season = await prisma.season.findUnique({
      where: { id: session.seasonId },
    })

    // Kullanıcı bilgisi
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    })

    // Özet hesaplama
    const summaryByVertical: Record<string, { quantity: number; bafTotal: number; psfTotal: number }> = {}
    let totalQuantity = 0
    let totalBAF = 0
    let totalPSF = 0

    const cartData = cart.items.map((item: any) => {
      const price = item.product.productPrices?.[0]
      const assortmentItems = item.assortment?.items || item.userAssortment?.items || []
      const assortmentType = item.assortment ? "Önerilen Asorti" : item.userAssortment ? "Kendin Yarat" : ""

      let itemTotal = 0
      const sizeQuantities: Record<string, number> = {}
      for (const ai of assortmentItems) {
        sizeQuantities[ai.sizeUS] = ai.quantity * item.quantity
        itemTotal += ai.quantity * item.quantity
      }

      const bafPrice = price?.bafPrice || 0
      const psfPrice = price?.psfPrice || 0
      const bafTotal = bafPrice * itemTotal
      const psfTotal = psfPrice * itemTotal

      // Özete ekle
      const vertical = item.product.productVertical || "Diğer"
      if (!summaryByVertical[vertical]) {
        summaryByVertical[vertical] = { quantity: 0, bafTotal: 0, psfTotal: 0 }
      }
      summaryByVertical[vertical].quantity += itemTotal
      summaryByVertical[vertical].bafTotal += bafTotal
      summaryByVertical[vertical].psfTotal += psfTotal

      totalQuantity += itemTotal
      totalBAF += bafTotal
      totalPSF += psfTotal

      return {
        productCode: item.product.code,
        productName: item.product.name,
        productCategory: item.product.productCategory || "",
        gender: item.product.gender || "",
        productVertical: item.product.productVertical || "",
        locationCode: item.location?.locationCode || "",
        locationName: item.location?.locationName || "",
        assortmentType,
        assortmentMultiplier: item.quantity,
        totalQuantity: itemTotal,
        bafPrice,
        psfPrice,
        bafTotal,
        psfTotal,
        sizeQuantities,
      }
    })

    // HTML olarak PDF oluştur (basit yaklaşım)
    const now = new Date()
    const dateStr = now.toLocaleDateString("tr-TR")
    const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Sepet - ${dateStr}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 10px; padding: 20px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 10px; }
    .logo { font-size: 24px; font-weight: bold; }
    .info { text-align: right; }
    h1 { font-size: 18px; margin-bottom: 20px; }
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
      <p><strong>Sezon:</strong> ${season?.name || "-"}</p>
      <p><strong>Kullanıcı:</strong> ${user?.email || "-"}</p>
      <p><strong>Tarih:</strong> ${dateStr} ${timeStr}</p>
    </div>
  </div>

  <h1>Sipariş Sepeti</h1>

  <table>
    <thead>
      <tr>
        <th>Ürün Kodu</th>
        <th>Ürün Adı</th>
        <th>Kategori</th>
        <th>Gender</th>
        <th>Vertical</th>
        <th>Lokasyon</th>
        <th>Asorti</th>
        <th class="text-right">Asorti Katı</th>
        <th class="text-right">Toplam Adet</th>
        <th class="text-right">BAF €</th>
        <th class="text-right">PSF €</th>
        <th class="text-right">BAF Toplam €</th>
        <th class="text-right">PSF Toplam €</th>
      </tr>
    </thead>
    <tbody>
      ${cartData
        .map(
          (item: any) => `
        <tr>
          <td>${item.productCode}</td>
          <td>${item.productName}</td>
          <td>${item.productCategory}</td>
          <td>${item.gender}</td>
          <td>${item.productVertical}</td>
          <td>${item.locationName}</td>
          <td>${item.assortmentType}</td>
          <td class="text-right">${item.assortmentMultiplier}</td>
          <td class="text-right">${item.totalQuantity}</td>
          <td class="text-right">€${item.bafPrice.toFixed(2)}</td>
          <td class="text-right">€${item.psfPrice.toFixed(2)}</td>
          <td class="text-right">€${item.bafTotal.toFixed(2)}</td>
          <td class="text-right">€${item.psfTotal.toFixed(2)}</td>
        </tr>
      `
        )
        .join("")}
      <tr class="total-row">
        <td colspan="8">TOPLAM</td>
        <td class="text-right">${totalQuantity}</td>
        <td colspan="2"></td>
        <td class="text-right">€${totalBAF.toFixed(2)}</td>
        <td class="text-right">€${totalPSF.toFixed(2)}</td>
      </tr>
    </tbody>
  </table>

  <div class="summary">
    <h2>Özet (Product Vertical Bazında)</h2>
    <table>
      <thead>
        <tr>
          <th>Product Vertical</th>
          <th class="text-right">Toplam Adet</th>
          <th class="text-right">BAF Toplam €</th>
          <th class="text-right">PSF Toplam €</th>
        </tr>
      </thead>
      <tbody>
        ${Object.entries(summaryByVertical)
          .map(
            ([vertical, data]: [string, any]) => `
          <tr>
            <td>${vertical}</td>
            <td class="text-right">${data.quantity}</td>
            <td class="text-right">€${data.bafTotal.toFixed(2)}</td>
            <td class="text-right">€${data.psfTotal.toFixed(2)}</td>
          </tr>
        `
          )
          .join("")}
        <tr class="total-row">
          <td>GENEL TOPLAM</td>
          <td class="text-right">${totalQuantity}</td>
          <td class="text-right">€${totalBAF.toFixed(2)}</td>
          <td class="text-right">€${totalPSF.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div class="footer">
    <p>Bu belge ${dateStr} tarihinde ${timeStr} saatinde oluşturulmuştur.</p>
  </div>
</body>
</html>
    `

    // HTML olarak döndür (kullanıcı tarayıcıdan yazdırabilir veya PDF'e kaydedebilir)
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="sepet_${now.toISOString().slice(0, 10)}.html"`,
      },
    })
  } catch (error: any) {
    console.error("PDF export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
