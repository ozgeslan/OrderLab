import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// PUT /api/customer/assortments/[id] - Asorti güncelle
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

    const body = await request.json()
    const { name, productGroup, gender, items } = body

    // Asortiyi bul ve kullanıcıya ait olduğunu kontrol et
    const assortment = await prisma.userAssortment.findUnique({
      where: { id: params.id },
    })

    if (!assortment) {
      return NextResponse.json({ error: "Asorti bulunamadı" }, { status: 404 })
    }

    if (assortment.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Mevcut item'ları sil
    await prisma.userAssortmentItem.deleteMany({
      where: { userAssortmentId: params.id },
    })

    // Güncelle
    const updatedAssortment = await prisma.userAssortment.update({
      where: { id: params.id },
      data: {
        name: name || assortment.name,
        productGroup: productGroup !== undefined ? productGroup : assortment.productGroup,
        gender: gender !== undefined ? gender : assortment.gender,
        sizeDistribution: items ? JSON.stringify(items) : assortment.sizeDistribution,
        items: items
          ? {
              create: items.map((item: { sizeUS: string; quantity: number }) => ({
                sizeUS: item.sizeUS,
                quantity: item.quantity,
              })),
            }
          : undefined,
      },
      include: {
        items: true,
      },
    })

    return NextResponse.json(updatedAssortment)
  } catch (error: any) {
    console.error("Asorti güncelleme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// DELETE /api/customer/assortments/[id] - Asorti sil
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

    // Asortiyi bul ve kullanıcıya ait olduğunu kontrol et
    const assortment = await prisma.userAssortment.findUnique({
      where: { id: params.id },
    })

    if (!assortment) {
      return NextResponse.json({ error: "Asorti bulunamadı" }, { status: 404 })
    }

    if (assortment.userId !== session.user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Sil (items cascade ile silinecek)
    await prisma.userAssortment.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Asorti silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
