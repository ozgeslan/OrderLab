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
    const status = searchParams.get("status")

    const where: any = {}
    if (status && status !== "all") {
      where.status = status
    }

    const ranges = await prisma.range.findMany({
      where,
      include: {
        items: true,
      },
      orderBy: {
        name: "asc",
      },
    })

    return NextResponse.json(ranges)
  } catch (error) {
    console.error("Aralık listesi hatası:", error)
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

    // Beden validasyonu
    if (!sizes || !Array.isArray(sizes) || sizes.length === 0) {
      return NextResponse.json({ error: "En az bir beden seçilmelidir" }, { status: 400 })
    }

    const validSizes = sizes.filter((s: string) => s && s.trim())
    if (validSizes.length === 0) {
      return NextResponse.json({ error: "En az bir beden seçilmelidir" }, { status: 400 })
    }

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

    // Aynı isim kontrolü - uyarı ile güncelleme seçeneği
    const existing = await prisma.range.findUnique({
      where: { name: trimmedName },
      include: { items: true },
    })

    if (existing) {
      // Aynı isim + farklı dağılım kontrolü
      const newSizesSorted = [...validSizes].sort()
      const existingSizes = existing.items.map((item) => item.sizeUS).sort()
      
      const hasSameDistribution = 
        newSizesSorted.length === existingSizes.length &&
        newSizesSorted.every((size, index) => size === existingSizes[index])
      
      if (!hasSameDistribution) {
        // Aynı isim + farklı dağılım - güncelleme seçeneği
        if (!force) {
          return NextResponse.json({ 
            warning: true,
            message: `İçerde '${trimmedName}' adında aralık mevcut. Güncellemek istediğinize emin misiniz?`,
            existingRangeName: trimmedName,
            update: true,
          }, { status: 200 })
        } else {
          // Force flag'i varsa güncelleme yapılacak
          await prisma.rangeItem.deleteMany({
            where: { rangeId: existing.id },
          })
          
          const updated = await prisma.range.update({
            where: { id: existing.id },
            data: {
              description: description?.trim() || null,
              status,
              items: {
                create: validSizes.map((size: string) => ({ sizeUS: size.trim() })),
              },
            },
            include: { items: true },
          })
          
          return NextResponse.json(updated, { status: 200 })
        }
      }
      // Aynı isim + aynı dağılım durumu birebir aynı dağılım kontrolünde ele alınacak
    }

    // Birebir aynı dağılım kontrolü (force flag'i yoksa)
    if (!force) {
      // Tüm aralıkları ve item'larını al
      const allRanges = await prisma.range.findMany({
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

    // Aralık oluştur
    const range = await prisma.range.create({
      data: {
        name: trimmedName,
        description: description?.trim() || null,
        status: status || "Aktif",
        items: {
          create: validSizes.map((size: string) => ({
            sizeUS: size.trim(),
          })),
        },
      },
      include: {
        items: true,
      },
    })

    return NextResponse.json(range, { status: 201 })
  } catch (error: any) {
    console.error("Aralık oluşturma hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu aralık adı zaten tanımlı" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
