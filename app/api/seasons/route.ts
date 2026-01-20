import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const status = searchParams.get("status")

    const where: any = {}
    if (status) {
      where.status = status
    }

    // Customer rolü için sadece visibleToCustomer: true olan sezonları göster
    if (session.user.role === "customer") {
      where.visibleToCustomer = true
      // Customer için status kontrolü de yap (varsayılan olarak sadece Aktif sezonlar)
      if (!status) {
        where.status = "Aktif"
      }
    }

    const seasons = await prisma.season.findMany({
      where,
      orderBy: {
        code: "asc",
      },
    })

    return NextResponse.json(seasons)
  } catch (error) {
    console.error("Sezon listesi hatası:", error)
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
    const { code, name, markupSeason, visibleToCustomer, startDate, endDate, status } = body

    // Validasyonlar
    if (!code || !name || !markupSeason) {
      return NextResponse.json(
        { error: "Sezon kodu, adı ve markup sezonu zorunludur" },
        { status: 400 }
      )
    }

    // Aynı kod kontrolü
    const existingSeason = await prisma.season.findUnique({
      where: { code },
    })

    if (existingSeason) {
      return NextResponse.json(
        { error: "Bu sezon kodu zaten kullanılmaktadır" },
        { status: 400 }
      )
    }

    // MarkupSeason artık free text olduğu için sadece boş olmaması kontrol ediliyor
    // Veritabanında var olup olmadığı kontrol edilmiyor

    const season = await prisma.season.create({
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

    return NextResponse.json(season, { status: 201 })
  } catch (error: any) {
    console.error("Sezon oluşturma hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Bu sezon kodu zaten kullanılmaktadır" },
        { status: 400 }
      )
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
