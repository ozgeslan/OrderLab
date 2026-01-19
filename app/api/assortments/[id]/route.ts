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

    const assortment = await prisma.assortment.findUnique({
      where: { id: params.id },
      include: {
        items: true,
      },
    })

    if (!assortment) {
      return NextResponse.json({ error: "Asorti bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(assortment)
  } catch (error) {
    console.error("Asorti detay hatası:", error)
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
    const { status, items } = body

    // Items validasyonu
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "En az bir beden ve miktar tanımlanmalıdır" }, { status: 400 })
    }

    // Her item'ı validate et - TÜM bedenler için EU karşılığı kontrolü yap
    const invalidSizes: string[] = []
    for (const item of items) {
      if (!item.sizeUS || !item.quantity || parseInt(item.quantity) <= 0) {
        return NextResponse.json({ error: "Tüm bedenler için geçerli miktar girilmelidir" }, { status: 400 })
      }
      
      const trimmedSize = item.sizeUS.trim()
      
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

    // Mevcut item'ları sil ve yenilerini oluştur
    await prisma.assortmentItem.deleteMany({
      where: { assortmentId: params.id },
    })

    const assortment = await prisma.assortment.update({
      where: { id: params.id },
      data: {
        status,
        items: {
          create: items.map((item: any) => ({
            sizeUS: item.sizeUS,
            quantity: parseInt(item.quantity),
          })),
        },
      },
      include: {
        items: true,
      },
    })

    return NextResponse.json(assortment)
  } catch (error) {
    console.error("Asorti güncelleme hatası:", error)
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

    await prisma.assortment.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Asorti silindi" })
  } catch (error) {
    console.error("Asorti silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
