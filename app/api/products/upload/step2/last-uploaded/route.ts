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

    // Sezon bilgisini session'dan al
    const seasonId = session.seasonId

    if (!seasonId) {
      return NextResponse.json({ error: "Sezon seçilmemiş" }, { status: 400 })
    }

    // Seçili sezona ait tüm ürünleri getir (segment, range, price bilgileriyle birlikte)
    const recentProducts = await prisma.product.findMany({
      where: {
        seasonId: seasonId,
      },
      orderBy: {
        updatedAt: "desc",
      },
      // Limit kaldırıldı - tüm ürünleri getir
      include: {
        productSegments: {
          where: { seasonId },
          include: {
            segment: true,
          },
        },
        productRanges: {
          where: { seasonId },
          include: {
            range: true,
          },
        },
        productPrices: {
          where: { seasonId },
        },
      },
    })

    // Formatla: Segment, Range, PSF Döviz, PSF TRY bilgilerini ekle
    const formattedProducts = recentProducts.map((product) => {
      // Segment bilgisini birleştir
      const segments = product.productSegments
        .map((ps) => ps.segment.name)
        .join(", ") || null

      // Range bilgisini al (ilk range'i al, genelde tek olur)
      const range = product.productRanges.length > 0 
        ? product.productRanges[0].range.name 
        : null

      // PSF Döviz bilgisini al (Dolar, Euro, Sterlin)
      const psfDovizPrice = product.productPrices.find(
        (pp) => pp.currency === "Dolar" || pp.currency === "Euro" || pp.currency === "Sterlin"
      )
      const psfDoviz = psfDovizPrice 
        ? `${psfDovizPrice.price} ${psfDovizPrice.currency}` 
        : null

      // PSF TRY bilgisini al
      const psfTryPrice = product.productPrices.find(
        (pp) => pp.currency === "PSF TRY"
      )
      const psfTry = psfTryPrice ? psfTryPrice.price.toString() : null

      return {
        code: product.code,
        name: product.name,
        brand: product.brand,
        styleCode: product.styleCode,
        colorCode: product.colorCode,
        colorDescription: product.colorDescription,
        modelName: product.modelName,
        collectionName: product.collectionName,
        productGroup: product.productGroup,
        gender: product.gender,
        division: product.division,
        subCategory: product.subCategory,
        productTypeL1: product.productTypeL1,
        productTypeL2: product.productTypeL2,
        productTypeL3: product.productTypeL3,
        fitType: product.fitType,
        sub1: product.sub1,
        sub2: product.sub2,
        waterproofing: product.waterproofing,
        heelHeight: product.heelHeight,
        carbonPlate: product.carbonPlate,
        pronationType: product.pronationType,
        cushioning: product.cushioning,
        pace: product.pace,
        distance: product.distance,
        surface: product.surface,
        runner: product.runner,
        wtw: product.wtw,
        drop: product.drop,
        recommendedAssortment: product.recommendedAssortment,
        status: product.status,
        marketingLevel: product.marketingLevel,
        segment: segments,
        range: range,
        psfDoviz: psfDoviz,
        psfTry: psfTry,
      }
    })

    return NextResponse.json({
      savedProducts: formattedProducts,
      uploadDate: recentProducts.length > 0 ? recentProducts[0].updatedAt : null,
    })
  } catch (error: any) {
    console.error("Last uploaded products error:", error)
    return NextResponse.json(
      { error: error.message || "Ürünler yüklenirken bir hata oluştu" },
      { status: 500 }
    )
  }
}
