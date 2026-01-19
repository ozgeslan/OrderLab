import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "admin" && session.user.role !== "customer")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const season = await prisma.season.findUnique({
      where: { id },
    })

    if (!season) {
      return NextResponse.json({ error: "Sezon bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(season)
  } catch (error) {
    console.error("Sezon detay hatası:", error)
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
    const { code, name, markupSeason, visibleToCustomer, startDate, endDate, status } = body

    // Mevcut sezonu kontrol et
    const existingSeason = await prisma.season.findUnique({
      where: { id: params.id },
    })

    if (!existingSeason) {
      return NextResponse.json({ error: "Sezon bulunamadı" }, { status: 404 })
    }

    // Validasyonlar
    if (!code || !name || !markupSeason) {
      return NextResponse.json(
        { error: "Sezon kodu, adı ve markup sezonu zorunludur" },
        { status: 400 }
      )
    }

    // Aynı kod kontrolü (kendisi hariç)
    if (code !== existingSeason.code) {
      const codeExists = await prisma.season.findUnique({
        where: { code },
      })

      if (codeExists) {
        return NextResponse.json(
          { error: "Bu sezon kodu zaten kullanılmaktadır" },
          { status: 400 }
        )
      }
    }

    // MarkupSeason artık free text olduğu için sadece boş olmaması kontrol ediliyor
    // Veritabanında var olup olmadığı kontrol edilmiyor

    const season = await prisma.season.update({
      where: { id: params.id },
      data: {
        code,
        name,
        markupSeason: markupSeason,
        visibleToCustomer: visibleToCustomer ?? false,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        status: status || "Aktif",
      },
    })

    return NextResponse.json(season)
  } catch (error: any) {
    console.error("Sezon güncelleme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Bu sezon kodu zaten kullanılmaktadır" },
        { status: 400 }
      )
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
