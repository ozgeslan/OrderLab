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
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const role = await prisma.role.findUnique({
      where: { id: params.id },
    })

    if (!role) {
      return NextResponse.json({ error: "Rol bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(role)
  } catch (error) {
    console.error("Rol detay hatası:", error)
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
    const { name, description, permissions } = body

    // Validasyonlar
    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Rol adı zorunludur" }, { status: 400 })
    }

    const trimmedName = name.trim()

    // Aynı isim kontrolü (kendisi hariç)
    const existing = await prisma.role.findFirst({
      where: {
        name: trimmedName,
        id: { not: params.id },
      },
    })

    if (existing) {
      return NextResponse.json({ error: "Bu rol adı zaten tanımlı" }, { status: 400 })
    }

    const role = await prisma.role.update({
      where: { id: params.id },
      data: {
        name: trimmedName,
        description: description?.trim() || null,
        permissions: permissions ? JSON.stringify(permissions) : null,
      },
    })

    return NextResponse.json(role)
  } catch (error: any) {
    console.error("Rol güncelleme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu rol adı zaten tanımlı" }, { status: 400 })
    }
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

    await prisma.role.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Rol silindi" })
  } catch (error) {
    console.error("Rol silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
