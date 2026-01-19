import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// POST /api/customer/user-assortments - Yeni UserAssortment oluştur
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, productGroup, gender, items } = body

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Items array zorunludur" }, { status: 400 })
    }

    // UserAssortment oluştur
    const userAssortment = await prisma.userAssortment.create({
      data: {
        userId: session.user.id,
        name: name || `Custom Assortment - ${new Date().toISOString()}`,
        productGroup: productGroup || null,
        gender: gender || null,
        sizeDistribution: JSON.stringify(
          items.reduce((acc: Record<string, number>, item: any) => {
            acc[item.sizeUS] = item.quantity
            return acc
          }, {})
        ),
        items: {
          create: items
            .filter((item: any) => item.quantity > 0)
            .map((item: any) => ({
              sizeUS: item.sizeUS,
              quantity: parseInt(item.quantity) || 0,
            })),
        },
      },
      include: {
        items: true,
      },
    })

    return NextResponse.json(userAssortment, { status: 201 })
  } catch (error: any) {
    console.error("UserAssortment oluşturma hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
