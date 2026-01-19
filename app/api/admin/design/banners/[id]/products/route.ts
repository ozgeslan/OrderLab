import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const bannerProducts = await prisma.bannerProduct.findMany({
      where: { bannerId: params.id },
      include: {
        product: true,
        homepageProductGroup: true,
      },
      orderBy: { order: "asc" },
    })

    return NextResponse.json(bannerProducts)
  } catch (error: any) {
    console.error("Banner ürünleri listesi hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { productIds, homepageProductGroupId } = body

    if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
      return NextResponse.json(
        { error: "En az bir ürün seçilmelidir" },
        { status: 400 }
      )
    }

    // Banner'ın var olduğunu kontrol et
    const banner = await prisma.banner.findUnique({
      where: { id: params.id },
    })

    if (!banner) {
      return NextResponse.json({ error: "Banner bulunamadı" }, { status: 404 })
    }

    // Mevcut ürünleri sil
    await prisma.bannerProduct.deleteMany({
      where: { bannerId: params.id },
    })

    // Yeni ürünleri ekle
    const bannerProducts = await Promise.all(
      productIds.map((productId: string, index: number) =>
        prisma.bannerProduct.create({
          data: {
            bannerId: params.id,
            productId,
            homepageProductGroupId: homepageProductGroupId || null,
            order: index,
          },
        })
      )
    )

    return NextResponse.json(bannerProducts, { status: 201 })
  } catch (error: any) {
    console.error("Banner ürün atama hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

