import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "admin" && session.user.role !== "customer")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const productAssortment = await prisma.productAssortment.findUnique({
      where: { id: params.id },
      include: {
        product: true,
        assortment: {
          include: {
            items: true,
          },
        },
        season: true,
      },
    })

    if (!productAssortment) {
      return NextResponse.json({ error: "Ürün-Asorti dağılımı bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(productAssortment)
  } catch (error) {
    console.error("Ürün-Asorti dağılım detay hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { assortmentId } = body

    if (!assortmentId) {
      return NextResponse.json({ error: "Asorti bilgisi zorunludur" }, { status: 400 })
    }

    // Asorti bilgisini al
    const assortment = await prisma.assortment.findUnique({
      where: { id: assortmentId },
      select: { code: true },
    })

    if (!assortment) {
      return NextResponse.json({ error: "Asorti bulunamadı" }, { status: 400 })
    }

    const productAssortment = await prisma.productAssortment.update({
      where: { id: params.id },
      data: {
        assortmentId,
      },
      include: {
        product: true,
        assortment: {
          include: {
            items: true,
          },
        },
        season: true,
      },
    })

    // Product.recommendedAssortment'ı da güncelle
    await prisma.product.update({
      where: { id: productAssortment.productId },
      data: { recommendedAssortment: assortment.code },
    })

    return NextResponse.json(productAssortment)
  } catch (error: any) {
    console.error("Ürün-Asorti dağılım güncelleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await prisma.productAssortment.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Ürün-Asorti dağılımı silindi" })
  } catch (error) {
    console.error("Ürün-Asorti dağılım silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
