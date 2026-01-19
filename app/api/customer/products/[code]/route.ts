import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const { code } = await params
    const productCode = code?.trim()

    if (!productCode) {
      return NextResponse.json({ error: "Ürün kodu gerekli" }, { status: 400 })
    }

    // 1. Ürünü getir
    const product = await prisma.product.findFirst({
      where: {
        code: productCode,
        seasonId: session.seasonId,
      },
      include: {
        productPrices: {
          where: {
            seasonId: session.seasonId,
          },
        },
        productRanges: {
          where: {
            seasonId: session.seasonId,
          },
          include: {
            range: {
              include: {
                items: true,
              },
            },
          },
        },
      },
    })

    if (!product) {
      return NextResponse.json({ error: "Ürün bulunamadı" }, { status: 404 })
    }

    // 2. Segment kontrolü (customer için)
    if (session.user.role === "customer") {
      const userCustomers = await prisma.userCustomer.findMany({
        where: {
          userId: session.user.id,
          authorization: true,
        },
        include: {
          customer: {
            include: {
              customerSegments: {
                include: {
                  segment: true,
                },
              },
            },
          },
        },
      })

      const userSegmentNames = new Set<string>()
      userCustomers.forEach((uc) => {
        uc.customer.customerSegments.forEach((cs) => {
          userSegmentNames.add(cs.segment.name)
        })
      })

      const productSegments = await prisma.productSegment.findMany({
        where: {
          productId: product.id,
          seasonId: session.seasonId,
        },
        include: {
          segment: true,
        },
      })

      const productSegmentNames = productSegments.map((ps) => ps.segment.name)
      const hasMatchingSegment = productSegmentNames.some((segmentName) =>
        userSegmentNames.has(segmentName)
      )

      if (!hasMatchingSegment && productSegmentNames.length > 0) {
        return NextResponse.json({ error: "Bu ürüne erişim yetkiniz yok" }, { status: 403 })
      }
    }

    // 3. Fiyat bilgilerini formatla
    const psfTry = product.productPrices.find((pp) => pp.currency === "PSF TRY")
    const psfCurrency = product.productPrices.find(
      (pp) => pp.currency === "Dolar" || pp.currency === "Euro" || pp.currency === "Sterlin"
    )

    // 4. Alternatif renkler (aynı styleCode, farklı colorCode)
    let colorVariants: any[] = []
    if (product.styleCode) {
      const variants = await prisma.product.findMany({
        where: {
          styleCode: product.styleCode,
          code: { not: product.code },
          seasonId: session.seasonId,
          status: "Aktif",
        },
        select: {
          id: true,
          code: true,
          name: true,
          colorCode: true,
          colorDescription: true,
        },
        orderBy: {
          colorCode: "asc",
        },
      })
      colorVariants = variants
    }

    // 5. Önerilen asorti (eğer varsa)
    let assortment: any = null
    if (product.recommendedAssortment) {
      const recommendedAssortment = await prisma.assortment.findUnique({
        where: { code: product.recommendedAssortment },
        include: {
          items: true,
        },
      })

      if (recommendedAssortment && recommendedAssortment.status === "Aktif") {
        assortment = {
          id: recommendedAssortment.id,
          code: recommendedAssortment.code,
          items: recommendedAssortment.items.map((item) => ({
            sizeUS: item.sizeUS,
            quantity: item.quantity,
          })),
        }
      }
    }

    // 6. ProductRange (ilk range'i al)
    let productRange: any = null
    if (product.productRanges.length > 0) {
      const pr = product.productRanges[0]
      productRange = {
        id: pr.id,
        range: {
          items: pr.range.items.map((item) => ({
            sizeUS: item.sizeUS,
          })),
        },
      }
    }

    // 7. Response formatla
    const response = {
      product: {
        id: product.id,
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
        sub1: product.sub1,
        sub2: product.sub2,
        marketingLevel: product.marketingLevel,
        psfTry: psfTry ? Number(psfTry.price) : null,
        psfCurrency: psfCurrency
          ? { price: Number(psfCurrency.price), currency: psfCurrency.currency }
          : null,
        waterproofing: product.waterproofing,
        heelHeight: product.heelHeight,
        carbonPlate: product.carbonPlate,
        pronationType: product.pronationType,
        cushioning: product.cushioning,
        pace: product.pace,
        distance: product.distance,
        surface: product.surface,
        runner: product.runner,
        recommendedAssortment: product.recommendedAssortment,
      },
      colorVariants,
      assortment,
      productRange,
    }

    return NextResponse.json(response)
  } catch (error: any) {
    console.error("Ürün detay hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
