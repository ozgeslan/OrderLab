import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/assortments - Kullanıcının kayıtlı asortilerini getir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const productGroup = searchParams.get("productGroup")
    const gender = searchParams.get("gender")

    let where: any = {
      userId: session.user.id,
    }

    if (productGroup) {
      where.productGroup = productGroup
    }
    if (gender) {
      where.gender = gender
    }

    const assortments = await prisma.userAssortment.findMany({
      where,
      include: {
        items: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json(assortments)
  } catch (error: any) {
    console.error("Kullanıcı asortileri getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST /api/customer/assortments - Yeni asorti kaydet
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, productGroup, gender, items } = body

    if (!name || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Asorti adı ve beden dağılımı zorunludur" },
        { status: 400 }
      )
    }

    // Asorti oluştur
    const assortment = await prisma.userAssortment.create({
      data: {
        userId: session.user.id,
        name,
        productGroup: productGroup || null,
        gender: gender || null,
        sizeDistribution: JSON.stringify(items),
        items: {
          create: items.map((item: { sizeUS: string; quantity: number }) => ({
            sizeUS: item.sizeUS,
            quantity: item.quantity,
          })),
        },
      },
      include: {
        items: true,
      },
    })

    return NextResponse.json(assortment, { status: 201 })
  } catch (error: any) {
    console.error("Asorti kaydetme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
