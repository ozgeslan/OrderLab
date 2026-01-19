import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// PUT /api/customer/user-assortments/[id] - UserAssortment güncelle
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
    const { items } = body

    if (!items || !Array.isArray(items)) {
      return NextResponse.json({ error: "Items array zorunludur" }, { status: 400 })
    }

    // UserAssortment'ı bul ve kullanıcının olduğunu kontrol et
    const userAssortment = await prisma.userAssortment.findUnique({
      where: { id },
      include: { items: true },
    })

    if (!userAssortment) {
      return NextResponse.json({ error: "UserAssortment bulunamadı" }, { status: 404 })
    }

    if (userAssortment.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Mevcut item'ları sil
    await prisma.userAssortmentItem.deleteMany({
      where: { userAssortmentId: id },
    })

    // Yeni item'ları oluştur
    const updatedUserAssortment = await prisma.userAssortment.update({
      where: { id },
      data: {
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

    return NextResponse.json(updatedUserAssortment)
  } catch (error: any) {
    console.error("UserAssortment güncelleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
