import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// POST /api/customer/orders/[id]/submit - Siparişi onaya gönder
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    // Siparişi getir
    const order = await prisma.order.findUnique({
      where: { id },
    })

    if (!order) {
      return NextResponse.json({ error: "Sipariş bulunamadı" }, { status: 404 })
    }

    // Kullanıcı kontrolü
    if (session.user.role === "customer" && order.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Sadece "Beklemede" durumundaki siparişler onaya gönderilebilir
    if (order.status !== "Beklemede") {
      return NextResponse.json(
        { error: "Sadece beklemede durumundaki siparişler onaya gönderilebilir" },
        { status: 400 }
      )
    }

    // Sözleşme onay kontrolü
    if (!order.contractApproved) {
      return NextResponse.json(
        { error: "Sözleşme onaylanmalıdır" },
        { status: 400 }
      )
    }

    // Siparişi onaya gönder
    const updatedOrder = await prisma.order.update({
      where: { id },
      data: {
        status: "Onaya Gönderildi",
        submittedAt: new Date(),
      },
      include: {
        customer: true,
        season: true,
        items: {
          include: {
            product: true,
            location: true,
          },
        },
      },
    })

    return NextResponse.json(updatedOrder)
  } catch (error: any) {
    console.error("Sipariş onaya gönderme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
