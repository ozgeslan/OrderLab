import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const groups = await prisma.homePageProductGroup.findMany({
      orderBy: { order: "asc" },
    })

    return NextResponse.json(groups)
  } catch (error: any) {
    console.error("Ürün grupları listesi hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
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

    // Aynı isim kontrolü
    const existing = await prisma.homePageProductGroup.findUnique({
      where: { name: name.trim() },
    })

    if (existing) {
      return NextResponse.json(
        { error: "Bu grup adı zaten kullanılıyor" },
        { status: 400 }
      )
    }

    const group = await prisma.homePageProductGroup.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        order: order || 0,
        isActive: true,
      },
    })

    return NextResponse.json(group, { status: 201 })
  } catch (error: any) {
    console.error("Ürün grubu oluşturma hatası:", error)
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

