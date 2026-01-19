import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/orders/[id] - Sipariş detayını getir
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
        user: {
          select: {
            id: true,
            email: true,
          },
        },
        season: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        customer: {
          select: {
            id: true,
            mainCustomerCode: true,
            mainCustomerName: true,
            locationCode: true,
            locationName: true,
            paymentMethod: true,
            paymentTerms: true,
          },
        },
        items: {
          include: {
            product: {
              include: {
                productPrices: {
                  where: {
                    seasonId: session.seasonId || undefined,
                  },
                },
              },
            },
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

    return NextResponse.json(order)
  } catch (error: any) {
    console.error("Sipariş detay hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PUT /api/customer/orders/[id] - Sipariş güncelle (sadece "Beklemede" durumunda)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { description } = body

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

    // Sadece "Beklemede" durumundaki siparişler düzenlenebilir
    if (order.status !== "Beklemede") {
      return NextResponse.json(
        { error: "Sadece beklemede durumundaki siparişler düzenlenebilir" },
        { status: 400 }
      )
    }

    // Açıklama uzunluk kontrolü
    if (description && description.length > 200) {
      return NextResponse.json(
        { error: "Açıklama en fazla 200 karakter olabilir" },
        { status: 400 }
      )
    }

    // Siparişi güncelle
    const updatedOrder = await prisma.order.update({
      where: { id },
      data: {
        description: description || null,
      },
      include: {
        customer: true,
        season: true,
        items: {
          include: {
            product: true,
            location: true,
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

    return NextResponse.json(updatedOrder)
  } catch (error: any) {
    console.error("Sipariş güncelleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
