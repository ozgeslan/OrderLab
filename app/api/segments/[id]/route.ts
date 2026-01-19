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

    const segment = await prisma.segment.findUnique({
      where: { id: params.id },
    })

    if (!segment) {
      return NextResponse.json({ error: "Segment bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(segment)
  } catch (error) {
    console.error("Segment detay hatası:", error)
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
    const { name, description, status } = body

    // Validasyonlar
    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Segment adı zorunludur" }, { status: 400 })
    }

    const trimmedName = name.trim()
    if (trimmedName.length > 10) {
      return NextResponse.json({ error: "Segment adı en fazla 10 karakter olabilir" }, { status: 400 })
    }

    if (description && description.length > 100) {
      return NextResponse.json({ error: "Segment açıklaması en fazla 100 karakter olabilir" }, { status: 400 })
    }

    // Aynı isim kontrolü (kendisi hariç)
    const existing = await prisma.segment.findFirst({
      where: {
        name: trimmedName,
        id: { not: params.id },
      },
    })

    if (existing) {
      return NextResponse.json({ error: "Bu segment adı zaten tanımlı" }, { status: 400 })
    }

    const segment = await prisma.segment.update({
      where: { id: params.id },
      data: {
        name: trimmedName,
        description: description?.trim() || null,
        status,
      },
    })

    return NextResponse.json(segment)
  } catch (error: any) {
    console.error("Segment güncelleme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu segment adı zaten tanımlı" }, { status: 400 })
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

    await prisma.segment.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Segment silindi" })
  } catch (error) {
    console.error("Segment silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
