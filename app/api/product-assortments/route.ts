import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "admin" && session.user.role !== "customer")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    // URL parametresinden seasonId alınır, yoksa session.seasonId kullanılır
    const seasonId = searchParams.get("seasonId") || session.seasonId
    const assortmentId = searchParams.get("assortmentId")
    const productId = searchParams.get("productId")

    const where: any = {}
    if (seasonId) where.seasonId = seasonId
    if (assortmentId) where.assortmentId = assortmentId
    if (productId) where.productId = productId

    const productAssortments = await prisma.productAssortment.findMany({
      where,
      include: {
        product: true,
        assortment: {
          include: {
            items: true,
          },
        },
        season: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    return NextResponse.json(productAssortments)
  } catch (error) {
    console.error("Ürün-Asorti dağılım listesi hatası:", error)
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
    const { productId, assortmentId } = body
    // seasonId body'den alınır, yoksa session.seasonId kullanılır
    const seasonId = body.seasonId || session.seasonId

    // Validasyonlar
    if (!productId || !assortmentId) {
      return NextResponse.json({ error: "Ürün ve asorti bilgisi zorunludur" }, { status: 400 })
    }
    
    if (!seasonId) {
      return NextResponse.json({ error: "Sezon seçilmemiş. Lütfen önce bir sezon seçin." }, { status: 400 })
    }

    // Mevcut kayıt kontrolü
    const existing = await prisma.productAssortment.findFirst({
      where: {
        productId,
        assortmentId,
        seasonId,
      },
    })

    if (existing) {
      return NextResponse.json({ error: "Bu ürün-asorti-sezon kombinasyonu zaten tanımlı" }, { status: 400 })
    }

    // Asorti bilgisini al
    const assortment = await prisma.assortment.findUnique({
      where: { id: assortmentId },
      select: { code: true },
    })

    if (!assortment) {
      return NextResponse.json({ error: "Asorti bulunamadı" }, { status: 400 })
    }

    // Yeni kayıt oluştur
    const productAssortment = await prisma.productAssortment.create({
      data: {
        productId,
        assortmentId,
        seasonId,
      },
      include: {
        product: true,
        assortment: {
          include: {
            items: true,
          },
        },
        season: true,
      },
    })

    // Product.recommendedAssortment'ı da güncelle
    await prisma.product.update({
      where: { id: productId },
      data: { recommendedAssortment: assortment.code },
    })

    return NextResponse.json(productAssortment, { status: 201 })
  } catch (error: any) {
    console.error("Ürün-Asorti dağılım oluşturma hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu ürün-asorti-sezon kombinasyonu zaten tanımlı" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
