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

    const searchParams = request.nextUrl.searchParams
    const status = searchParams.get("status")

    const where: any = {}
    if (status && status !== "all") {
      where.status = status
    }

    const segments = await prisma.segment.findMany({
      where,
      orderBy: {
        name: "asc",
      },
    })

    return NextResponse.json(segments)
  } catch (error) {
    console.error("Segment listesi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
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

    // Aynı isim kontrolü
    const existing = await prisma.segment.findUnique({
      where: { name: trimmedName },
    })

    if (existing) {
      return NextResponse.json({ error: "Bu segment adı zaten tanımlı" }, { status: 400 })
    }

    // Segment oluştur
    const segment = await prisma.segment.create({
      data: {
        name: trimmedName,
        description: description?.trim() || null,
        status: status || "Aktif",
      },
    })

    return NextResponse.json(segment, { status: 201 })
  } catch (error: any) {
    console.error("Segment oluşturma hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu segment adı zaten tanımlı" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
