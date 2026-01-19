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
    const rangeId = searchParams.get("rangeId")
    const productId = searchParams.get("productId")

    console.log("ProductRange API çağrısı - seasonId:", seasonId, "session.seasonId:", session.seasonId, "productId:", productId, "rangeId:", rangeId)

    const where: any = {}
    if (seasonId) where.seasonId = seasonId
    if (rangeId) where.rangeId = rangeId
    if (productId) where.productId = productId

    console.log("ProductRange where clause:", JSON.stringify(where))

    const productRanges = await prisma.productRange.findMany({
      where,
      include: {
        product: true,
        range: true,
        season: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    console.log("ProductRange sorgu sonucu:", productRanges.length, "kayıt bulundu")
    
    // Eğer productRange bulunamazsa, detaylı bilgi döndür
    if (productRanges.length === 0 && productId) {
      // Ürünün kendisini kontrol et
      const product = await prisma.product.findUnique({
        where: { id: productId },
        include: {
          productRanges: {
            include: {
              range: true,
              season: true,
            },
          },
        },
      })
      
      console.log("Ürün kontrolü - product:", product?.code, "productRanges sayısı:", product?.productRanges.length)
      
      if (product && product.productRanges.length > 0) {
        // Eğer ürünün productRanges'i varsa ama seasonId ile eşleşmediyse
        const matchingBySeason = product.productRanges.filter(pr => pr.seasonId === seasonId)
        if (matchingBySeason.length > 0) {
          console.log("SeasonId ile eşleşen productRange bulundu:", matchingBySeason.length)
          return NextResponse.json(matchingBySeason)
        }
        // SeasonId eşleşmediyse, ilk productRange'i döndür (fallback)
        console.log("SeasonId eşleşmedi - requested:", seasonId, "available:", product.productRanges.map(pr => pr.seasonId))
        console.log("Fallback: İlk productRange kullanılıyor:", product.productRanges[0].id)
        // İlk productRange'i döndür (kullanıcı farklı sezonda olsa bile çalışması için)
        return NextResponse.json([product.productRanges[0]])
      }
      
      // Hiç productRange yoksa
      console.log("Ürün için hiç productRange bulunamadı - productId:", productId, "productCode:", product?.code)
      return NextResponse.json({
        error: "ProductRange bulunamadı",
        productId,
        seasonId,
        productCode: product?.code,
        hasProductRanges: product?.productRanges.length > 0
      })
    }

    return NextResponse.json(productRanges)
  } catch (error) {
    console.error("Ürün-Aralık dağılım listesi hatası:", error)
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
    const { productId, rangeId } = body
    // seasonId body'den alınır, yoksa session.seasonId kullanılır
    const seasonId = body.seasonId || session.seasonId

    // Validasyonlar
    if (!productId || !rangeId) {
      return NextResponse.json({ error: "Ürün ve aralık bilgisi zorunludur" }, { status: 400 })
    }
    
    if (!seasonId) {
      return NextResponse.json({ error: "Sezon seçilmemiş. Lütfen önce bir sezon seçin." }, { status: 400 })
    }

    // Upsert mantığı: Eğer aynı ürün için aynı sezonda aralık varsa güncelle, yoksa oluştur
    const existing = await prisma.productRange.findFirst({
      where: {
        productId,
        seasonId,
      },
    })

    let productRange

    if (existing) {
      // Update: Mevcut aralığı yeni aralık ile güncelle
      productRange = await prisma.productRange.update({
        where: { id: existing.id },
        data: {
          rangeId,
        },
        include: {
          product: true,
          range: true,
          season: true,
        },
      })
    } else {
      // Create: Yeni kayıt oluştur
      productRange = await prisma.productRange.create({
        data: {
          productId,
          rangeId,
          seasonId,
        },
        include: {
          product: true,
          range: true,
          season: true,
        },
      })
    }

    return NextResponse.json(productRange, { status: existing ? 200 : 201 })
  } catch (error: any) {
    console.error("Ürün-Aralık dağılım oluşturma/güncelleme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu ürün-aralık-sezon kombinasyonu zaten tanımlı" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
