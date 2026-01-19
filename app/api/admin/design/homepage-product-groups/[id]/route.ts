import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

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
    const { name, description, order } = body

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "Grup adı zorunludur" },
        { status: 400 }
      )
    }

    // Aynı isim kontrolü (kendisi hariç)
    const existing = await prisma.homePageProductGroup.findFirst({
      where: {
        name: name.trim(),
        id: { not: params.id },
      },
    })

    if (existing) {
      return NextResponse.json(
        { error: "Bu grup adı zaten kullanılıyor" },
        { status: 400 }
      )
    }

    const group = await prisma.homePageProductGroup.update({
      where: { id: params.id },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        order: order || 0,
      },
    })

    return NextResponse.json(group)
  } catch (error: any) {
    console.error("Ürün grubu güncelleme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Bu grup adı zaten kullanılıyor" },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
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

    await prisma.homePageProductGroup.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Grup başarıyla silindi" })
  } catch (error: any) {
    console.error("Ürün grubu silme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

