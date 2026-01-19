import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/banners - Aktif banner'ları getir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const banners = await prisma.banner.findMany({
      where: {
        isActive: true,
      },
      include: {
        products: {
          include: {
            product: {
              include: {
                productPrices: {
                  where: session.seasonId
                    ? {
                        seasonId: session.seasonId,
                      }
                    : undefined,
                },
              },
            },
          },
        },
      },
      orderBy: {
        order: "asc",
      },
    })

    return NextResponse.json(banners)
  } catch (error: any) {
    console.error("Banner'lar getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
