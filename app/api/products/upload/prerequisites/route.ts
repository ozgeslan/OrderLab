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

    // seasonId artık login'den gelecek, şimdilik opsiyonel
    const { searchParams } = new URL(request.url)
    const seasonId = searchParams.get("seasonId")

    // Ön koşul kontrolleri (raw SQL fallback ile)
    let featureDictionaryCount = 0
    try {
      featureDictionaryCount = await prisma.featureDictionary.count()
    } catch (error: any) {
      // Raw SQL fallback
      const result = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT COUNT(*) as count FROM feature_dictionary`
      )
      featureDictionaryCount = Number(result[0]?.count || 0)
    }

    const [segmentsCount, rangesCount, assortmentsCount, sizeMappingsCount] = await Promise.all([
      prisma.segment.count({ where: { status: "Aktif" } }),
      prisma.range.count({ where: { status: "Aktif" } }),
      prisma.assortment.count({ where: { status: "Aktif" } }),
      prisma.sizeMapping.count(),
    ])

    const prerequisites = {
      featureDictionary: {
        completed: featureDictionaryCount > 0,
        count: featureDictionaryCount,
        message: featureDictionaryCount > 0
          ? `${featureDictionaryCount} adet özellik tanımı mevcut`
          : "Özellik sözlüğü (Feature Dictionary) yüklenmemiş",
      },
      segments: {
        completed: segmentsCount > 0,
        count: segmentsCount,
        message: segmentsCount > 0
          ? `${segmentsCount} adet segment tanımı mevcut`
          : "Segment tanımları yüklenmemiş",
      },
      ranges: {
        completed: rangesCount > 0,
        count: rangesCount,
        message: rangesCount > 0
          ? `${rangesCount} adet aralık tanımı mevcut`
          : "Aralık tanımları yüklenmemiş",
      },
      assortments: {
        completed: assortmentsCount > 0,
        count: assortmentsCount,
        message: assortmentsCount > 0
          ? `${assortmentsCount} adet asorti tanımı mevcut`
          : "Asorti tanımları yüklenmemiş",
      },
      sizeMappings: {
        completed: sizeMappingsCount > 0,
        count: sizeMappingsCount,
        message: sizeMappingsCount > 0
          ? `${sizeMappingsCount} adet beden eşleşmesi mevcut`
          : "Beden eşleşmeleri (Size Mapping) yüklenmemiş",
      },
    }

    const allCompleted =
      prerequisites.featureDictionary.completed &&
      prerequisites.segments.completed &&
      prerequisites.ranges.completed &&
      prerequisites.assortments.completed &&
      prerequisites.sizeMappings.completed

    return NextResponse.json({
      prerequisites,
      allCompleted,
    })
  } catch (error: any) {
    console.error("Prerequisites check error:", error)
    return NextResponse.json(
      { error: error.message || "Ön koşul kontrolü sırasında bir hata oluştu" },
      { status: 500 }
    )
  }
}
