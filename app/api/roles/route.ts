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

    const roles = await prisma.role.findMany({
      orderBy: {
        name: "asc",
      },
    })

    return NextResponse.json(roles)
  } catch (error) {
    console.error("Rol listesi hatası:", error)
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
    const { name, description, permissions } = body

    // Validasyonlar
    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Rol adı zorunludur" }, { status: 400 })
    }

    const trimmedName = name.trim()

    // Aynı isim kontrolü
    const existing = await prisma.role.findUnique({
      where: { name: trimmedName },
    })

    if (existing) {
      return NextResponse.json({ error: "Bu rol adı zaten tanımlı" }, { status: 400 })
    }

    // Rol oluştur
    const role = await prisma.role.create({
      data: {
        name: trimmedName,
        description: description?.trim() || null,
        permissions: permissions ? JSON.stringify(permissions) : null,
      },
    })

    return NextResponse.json(role, { status: 201 })
  } catch (error: any) {
    console.error("Rol oluşturma hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu rol adı zaten tanımlı" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
