import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// PUT /api/customer/cart/items/[id] - Sepet öğesini güncelle
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const body = await request.json()
    const { assortmentId, locationId, quantity } = body

    // Sepet öğesini bul ve kullanıcının sepetine ait olduğunu kontrol et
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: params.id },
      include: {
        cart: true,
      },
    })

    if (!cartItem) {
      return NextResponse.json({ error: "Sepet öğesi bulunamadı" }, { status: 404 })
    }

    if (cartItem.cart.userId !== session.user.id || cartItem.cart.seasonId !== session.seasonId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Güncelle
    const updatedCartItem = await prisma.cartItem.update({
      where: { id: params.id },
      data: {
        assortmentId: assortmentId !== undefined ? assortmentId : cartItem.assortmentId,
        locationId: locationId !== undefined ? locationId : cartItem.locationId,
        quantity: quantity !== undefined ? quantity : cartItem.quantity,
      },
      include: {
        product: {
          include: {
            productPrices: {
              where: {
                seasonId: session.seasonId,
              },
            },
          },
        },
        assortment: {
          include: {
            items: true,
          },
        },
        location: true,
      },
    })

    return NextResponse.json(updatedCartItem)
  } catch (error: any) {
    console.error("Sepet öğesi güncelleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// DELETE /api/customer/cart/items/[id] - Sepet öğesini sil
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    // Sepet öğesini bul ve kullanıcının sepetine ait olduğunu kontrol et
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: params.id },
      include: {
        cart: true,
      },
    })

    if (!cartItem) {
      return NextResponse.json({ error: "Sepet öğesi bulunamadı" }, { status: 404 })
    }

    if (cartItem.cart.userId !== session.user.id || cartItem.cart.seasonId !== session.seasonId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Sil
    await prisma.cartItem.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Sepet öğesi silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
