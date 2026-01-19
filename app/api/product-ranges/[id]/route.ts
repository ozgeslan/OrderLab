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

    const productRange = await prisma.productRange.findUnique({
      where: { id: params.id },
      include: {
        product: true,
        range: {
          include: {
            items: true, // RangeItem'ları da getir
          },
        },
        season: true,
      },
    })

    if (!productRange) {
      return NextResponse.json({ error: "Ürün-Aralık dağılımı bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(productRange)
  } catch (error) {
    console.error("Ürün-Aralık dağılım detay hatası:", error)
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
    const { rangeId } = body

    if (!rangeId) {
      return NextResponse.json({ error: "Aralık bilgisi zorunludur" }, { status: 400 })
    }

    const productRange = await prisma.productRange.update({
      where: { id: params.id },
      data: {
        rangeId,
      },
      include: {
        product: true,
        range: true,
        season: true,
      },
    })

    return NextResponse.json(productRange)
  } catch (error: any) {
    console.error("Ürün-Aralık dağılım güncelleme hatası:", error)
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

    await prisma.productRange.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Ürün-Aralık dağılımı silindi" })
  } catch (error) {
    console.error("Ürün-Aralık dağılım silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
