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
    const search = searchParams.get("search")
    const codes = searchParams.get("codes")
    const seasonId = searchParams.get("seasonId") || session.seasonId

    const where: any = {}
    
    // Sezon filtresi - zorunlu
    if (seasonId) {
      where.seasonId = seasonId
    }

    if (codes) {
      // Virgülle ayrılmış kod listesi
      const codeList = codes.split(",").map((c) => c.trim()).filter(Boolean)
      where.code = { in: codeList }
    } else if (search) {
      where.OR = [
        { code: { contains: search } },
        { name: { contains: search } },
      ]
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        season: {
          select: { id: true, code: true, name: true }
        }
      },
      orderBy: {
        code: "asc",
      },
      take: 50, // Autocomplete için limit
    })

    return NextResponse.json(products)
  } catch (error) {
    console.error("Ürün listesi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST: Çok fazla ürün kodu için (431 hatası önlemek için)
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { codes } = body
    const seasonId = body.seasonId || session.seasonId

    if (!codes || !Array.isArray(codes)) {
      return NextResponse.json(
        { error: "codes array gerekli" },
        { status: 400 }
      )
    }

    const where: any = {
      code: { in: codes },
    }
    
    // Sezon filtresi - opsiyonel (Excel yükleme için sezon filtresi olmayabilir)
    if (seasonId) {
      where.seasonId = seasonId
    }

    const products = await prisma.product.findMany({
      where,
      select: {
        id: true,
        code: true,
        name: true,
      },
      orderBy: {
        code: "asc",
      },
      // POST request için limit yok (Excel yükleme için)
    })

    return NextResponse.json(products)
  } catch (error) {
    console.error("Ürün listesi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
