import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/orders/export-pdf - Tüm siparişleri PDF olarak indir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const orders = await prisma.order.findMany({
      where: {
        userId: session.user.id,
        seasonId: session.seasonId,
      },
      include: {
        season: true,
        customer: true,
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    const now = new Date()
    const dateStr = now.toLocaleDateString("tr-TR")
    const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })

    const ordersHtml = orders.map((order) => `
      <tr>
        <td>${order.season.name}</td>
        <td>${order.customer.locationName || order.customer.locationCode || "-"}</td>
        <td>${new Date(order.createdAt).toLocaleDateString("tr-TR")}</td>
        <td class="text-right">${order.totalQuantity}</td>
        <td class="text-right">€${parseFloat(order.totalAmount.toString()).toFixed(2)}</td>
        <td>${order.status}</td>
      </tr>
    `).join("")

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Siparişler - ${dateStr}</title>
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
    .footer { margin-top: 30px; text-align: center; font-size: 9px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">ASICS</div>
    <div class="info">
      <p><strong>Tarih:</strong> ${dateStr} ${timeStr}</p>
    </div>
  </div>

  <h1>Siparişlerim</h1>

  <table>
    <thead>
      <tr>
        <th>Sezon</th>
        <th>Lokasyon</th>
        <th>Tarih</th>
        <th class="text-right">Toplam Adet</th>
        <th class="text-right">Toplam Tutar</th>
        <th>Durum</th>
      </tr>
    </thead>
    <tbody>
      ${ordersHtml}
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
        "Content-Disposition": `attachment; filename="siparisler_${now.toISOString().slice(0, 10)}.html"`,
      },
    })
  } catch (error: any) {
    console.error("PDF export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
