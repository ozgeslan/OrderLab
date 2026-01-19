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

    const assortments = await prisma.assortment.findMany({
      where,
      include: {
        items: true,
      },
      orderBy: {
        code: "asc",
      },
    })

    return NextResponse.json(assortments)
  } catch (error) {
    console.error("Asorti listesi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Prisma client kontrolü
    if (!prisma) {
      console.error("Prisma client bulunamadı")
      return NextResponse.json({ error: "Database connection error: Prisma client not initialized" }, { status: 500 })
    }

    if (!prisma.assortment) {
      console.error("Prisma assortment modeli bulunamadı. Lütfen 'npx prisma generate' çalıştırın.")
      return NextResponse.json({ error: "Database connection error: Prisma models not generated. Please run 'npx prisma generate'" }, { status: 500 })
    }

    const body = await request.json()
    const { code, status, items, force } = body

    // Validasyonlar
    if (!code || !code.trim()) {
      return NextResponse.json({ error: "Asorti kodu zorunludur" }, { status: 400 })
    }

    const trimmedCode = code.trim()
    if (trimmedCode.length > 20) {
      return NextResponse.json({ error: "Asorti kodu en fazla 20 karakter olabilir" }, { status: 400 })
    }

    // Items validasyonu eklendi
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

    // Uyarı mesajlarını biriktir
    let warningMessages: string[] = []
    let hasUpdateWarning = false

    // Birebir aynı dağılım kontrolü (tüm asortilerde) - force flag'i yoksa
    if (!force) {
      const newItemsSorted = items
        .map((i: any) => ({ 
          sizeUS: i.sizeUS.trim(), 
          quantity: parseInt(i.quantity) 
        }))
        .sort((a: any, b: any) => a.sizeUS.localeCompare(b.sizeUS))
      
      // Tüm asortileri kontrol et
      const allAssortments = await prisma.assortment.findMany({
        include: { items: true },
      })
      
      for (const assortment of allAssortments) {
        const existingItemsSorted = assortment.items
          .map((i: any) => ({ sizeUS: i.sizeUS, quantity: i.quantity }))
          .sort((a: any, b: any) => a.sizeUS.localeCompare(b.sizeUS))
        
        const hasSameDistribution = 
          newItemsSorted.length === existingItemsSorted.length &&
          newItemsSorted.every((newItem: any, index: number) => 
            newItem.sizeUS === existingItemsSorted[index].sizeUS &&
            newItem.quantity === existingItemsSorted[index].quantity
          )
        
        if (hasSameDistribution) {
          // Birebir aynı dağılım - uyarı mesajını biriktir
          warningMessages.push(`İçerde aynı dağılıma ait '${assortment.code}' kodu bulunmaktadır.`)
        }
      }
    }

    // Aynı kod kontrolü - uyarı ile güncelleme seçeneği
    const existing = await prisma.assortment.findUnique({
      where: { code: trimmedCode },
      include: { items: true },
    })

    if (existing) {
      // Aynı kod + farklı dağılım - güncelleme seçeneği
      if (!force) {
        warningMessages.push(`İçerde '${trimmedCode}' adında asorti mevcut. Güncellemek istediğinize emin misiniz?`)
        hasUpdateWarning = true
      } else {
        // Force flag'i varsa güncelleme yapılacak
        // Mevcut item'ları sil
        await prisma.assortmentItem.deleteMany({
          where: { assortmentId: existing.id },
        })
        
        // Yeni item'ları ekle
        const updated = await prisma.assortment.update({
          where: { id: existing.id },
          data: {
            status: status || existing.status,
            items: {
              create: items.map((item: any) => ({
                sizeUS: item.sizeUS.trim(),
                quantity: parseInt(item.quantity),
              })),
            },
          },
          include: { items: true },
        })
        
        return NextResponse.json(updated, { status: 200 })
      }
    }

    // Eğer uyarı mesajları varsa göster
    if (warningMessages.length > 0 && !force) {
      return NextResponse.json({ 
        warning: true,
        message: warningMessages.join(" "),
        existingCode: trimmedCode,
        update: hasUpdateWarning,
      }, { status: 200 })
    }

    // Asorti oluştur (birebir aynı dağılım varsa ve force flag'i varsa veya mevcut asorti yoksa)
    const assortment = await prisma.assortment.create({
      data: {
        code: trimmedCode,
        status: status || "Aktif",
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

    return NextResponse.json(assortment, { status: 201 })
  } catch (error: any) {
    console.error("Asorti oluşturma hatası:", error)
    console.error("Error details:", {
      message: error.message,
      code: error.code,
      stack: error.stack,
      prisma: !!prisma,
      assortment: !!prisma?.assortment,
    })
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu asorti kodu zaten tanımlı" }, { status: 400 })
    }
    return NextResponse.json({ 
      error: error.message || "Internal server error",
      details: process.env.NODE_ENV === "development" ? error.stack : undefined
    }, { status: 500 })
  }
}
