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

    const range = await prisma.range.findUnique({
      where: { id: params.id },
      include: {
        items: true,
      },
    })

    if (!range) {
      return NextResponse.json({ error: "Aralık bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(range)
  } catch (error) {
    console.error("Aralık detay hatası:", error)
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
    const { name, description, status, sizes, force } = body

    // Validasyonlar
    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Aralık adı zorunludur" }, { status: 400 })
    }

    const trimmedName = name.trim()
    if (trimmedName.length > 20) {
      return NextResponse.json({ error: "Aralık kodu en fazla 20 karakter olabilir" }, { status: 400 })
    }

    if (description && description.length > 100) {
      return NextResponse.json({ error: "Aralık açıklaması en fazla 100 karakter olabilir" }, { status: 400 })
    }

    if (sizes && (!Array.isArray(sizes) || sizes.length === 0)) {
      return NextResponse.json({ error: "En az bir beden seçilmelidir" }, { status: 400 })
    }

    // Beden US'lerin EU karşılığı kontrolü
    if (sizes && Array.isArray(sizes)) {
      const validSizes = sizes.filter((s: string) => s && s.trim())
      
      // EU karşılığı kontrolü - TÜM bedenler için kontrol yap
      const invalidSizes: string[] = []
      
      for (const size of validSizes) {
        const trimmedSize = size.trim()
        
        // sizeMapping tablosunda EU karşılığı var mı kontrol et
        const hasEUMapping = await prisma.sizeMapping.findFirst({
          where: { 
            sizeUS: trimmedSize,
            sizeEU: { not: "" }
          },
        })
        
        if (!hasEUMapping) {
          invalidSizes.push(trimmedSize)
        }
      }

      // Tüm geçersiz bedenleri toplu olarak göster
      if (invalidSizes.length > 0) {
        return NextResponse.json({ 
          error: `Beden US '${invalidSizes.join("', '")}' için EU karşılığı bulunamadı. Lütfen önce beden eşleştirme yapın.` 
        }, { status: 400 })
      }
    }

    // Aynı isim kontrolü (kendisi hariç)
    const existing = await prisma.range.findFirst({
      where: {
        name: trimmedName,
        id: { not: params.id },
      },
    })

    if (existing) {
      return NextResponse.json({ error: "Bu aralık adı zaten tanımlı" }, { status: 400 })
    }

    // Birebir aynı dağılım kontrolü (force flag'i yoksa)
    if (sizes && Array.isArray(sizes) && sizes.length > 0 && !force) {
      const validSizes = sizes.filter((s: string) => s && s.trim())
      
      // Tüm aralıkları ve item'larını al (mevcut aralık hariç)
      const allRanges = await prisma.range.findMany({
        where: {
          id: { not: params.id },
        },
        include: {
          items: {
            select: { sizeUS: true },
          },
        },
      })

      // Yeni aralığın bedenlerini sıralı olarak karşılaştır
      const newSizesSorted = [...validSizes].sort()

      // Her aralık için birebir eşleşme kontrolü
      for (const range of allRanges) {
        const existingSizes = range.items.map((item) => item.sizeUS).sort()
        
        // Birebir aynı dağılım kontrolü
        if (
          existingSizes.length === newSizesSorted.length &&
          existingSizes.every((size, index) => size === newSizesSorted[index])
        ) {
          return NextResponse.json(
            {
              warning: true,
              message: `Bu aralık aynı dağılıma sahip (${range.name}). Yine de kaydetmek ister misiniz?`,
              existingRangeName: range.name,
            },
            { status: 200 }
          )
        }
      }
    }

    // Önce mevcut items'ları sil, sonra yeni ones ekle
    if (sizes && Array.isArray(sizes)) {
      await prisma.rangeItem.deleteMany({
        where: { rangeId: params.id },
      })
    }

    const range = await prisma.range.update({
      where: { id: params.id },
      data: {
        name: trimmedName,
        description: description?.trim() || null,
        status,
        ...(sizes && Array.isArray(sizes) && {
          items: {
            create: sizes.map((size: string) => ({ sizeUS: size })),
          },
        }),
      },
      include: {
        items: true,
      },
    })

    return NextResponse.json(range)
  } catch (error: any) {
    console.error("Aralık güncelleme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu aralık adı zaten tanımlı" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await prisma.range.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Aralık silindi" })
  } catch (error) {
    console.error("Aralık silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
