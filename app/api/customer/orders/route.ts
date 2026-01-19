import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Decimal } from "@prisma/client/runtime/library"

// GET /api/customer/orders - Kullanıcının siparişlerini listele
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const orders = await prisma.order.findMany({
      where: {
        userId: session.user.id,
        seasonId: session.seasonId,
      },
      include: {
        customer: {
          select: {
            locationCode: true,
            locationName: true,
          },
        },
        season: {
          select: {
            name: true,
            code: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                code: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    // Her sipariş için ilk ve son ürün adedi ve tutarı hesapla
    const formattedOrders = orders.map((order) => {
      const items = order.items
      const firstItem = items[0]
      const lastItem = items[items.length - 1]

      // İlk ve son ürün adedi (toplam quantity)
      const firstQuantity = firstItem ? firstItem.quantity : 0
      const lastQuantity = lastItem ? lastItem.quantity : 0

      // İlk ve son ürün tutarı
      const firstAmount = firstItem ? parseFloat(firstItem.totalPrice.toString()) : 0
      const lastAmount = lastItem ? parseFloat(lastItem.totalPrice.toString()) : 0

      return {
        id: order.id,
        season: order.season.name,
        location: order.customer.locationName || order.customer.locationCode || "-",
        createdAt: order.createdAt,
        firstQuantity,
        lastQuantity,
        firstAmount,
        lastAmount,
        totalQuantity: order.totalQuantity,
        totalAmount: parseFloat(order.totalAmount.toString()),
        status: order.status,
      }
    })

    return NextResponse.json(formattedOrders)
  } catch (error: any) {
    console.error("Sipariş listesi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST /api/customer/orders - Sepetten sipariş oluştur
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    const body = await request.json()
    const { description, contractApproved } = body

    // Sözleşme onay kontrolü (opsiyonel - sipariş föyü sayfasında onaylanabilir)
    // contractApproved false ise sipariş oluşturulur ama onaya gönderilemez

    // Açıklama uzunluk kontrolü
    if (description && description.length > 200) {
      return NextResponse.json(
        { error: "Açıklama en fazla 200 karakter olabilir" },
        { status: 400 }
      )
    }

    // Sepeti getir
    const cart = await prisma.cart.findUnique({
      where: {
        userId_seasonId: {
          userId: session.user.id,
          seasonId: session.seasonId,
        },
      },
      include: {
        items: {
          include: {
            product: {
              include: {
                productPrices: {
                  where: {
                    seasonId: session.seasonId,
                  },
                },
              },
            },
            assortment: {
              include: {
                items: true,
              },
            },
            userAssortment: {
              include: {
                items: true,
              },
            },
            location: true,
          },
        },
      },
    })

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: "Sepet boş" }, { status: 400 })
    }

    // Kullanıcının ana cari bilgisini al (ilk item'dan location alınabilir veya userCustomers'dan)
    const userCustomer = await prisma.userCustomer.findFirst({
      where: {
        userId: session.user.id,
        authorization: true,
      },
      include: {
        customer: true,
      },
    })

    if (!userCustomer) {
      return NextResponse.json({ error: "Yetkili cari bulunamadı" }, { status: 400 })
    }

    // Sipariş için customer (location bazlı veya ana cari)
    // İlk item'dan location al, yoksa ana cari kullan
    const firstItemLocation = cart.items[0]?.location
    const orderCustomer = firstItemLocation || userCustomer.customer

    // Toplam tutar ve adet hesapla
    let totalAmount = new Decimal(0)
    let totalQuantity = 0

    const orderItems = []

    for (const cartItem of cart.items) {
      // Fiyat hesapla (currency'ye göre)
      const prices = cartItem.product.productPrices || []
      // PSF TRY veya PSF Döviz fiyatını bul
      const psfPriceRecord = prices.find((p: any) => 
        p.currency === "PSF TRY" || 
        p.currency === "PSF Euro" || 
        p.currency === "PSF Dolar" ||
        p.currency?.includes("PSF")
      )
      // BAF fiyatını bul (eğer varsa)
      const bafPriceRecord = prices.find((p: any) => 
        p.currency === "BAF" || 
        p.currency === "BAF Euro" || 
        p.currency === "BAF Dolar" ||
        p.currency?.includes("BAF")
      )
      
      // Öncelik: PSF TRY > PSF Döviz > BAF > 0
      const unitPrice = psfPriceRecord 
        ? new Decimal(psfPriceRecord.price.toString())
        : bafPriceRecord 
          ? new Decimal(bafPriceRecord.price.toString())
          : new Decimal(0)

      // Asorti miktarını hesapla
      let itemQuantity = 0
      const sizeQuantities: Record<string, number> = {}

      if (cartItem.assortment?.items) {
        // Önerilen asorti
        for (const ai of cartItem.assortment.items) {
          const qty = ai.quantity * cartItem.quantity
          sizeQuantities[ai.sizeUS] = qty
          itemQuantity += qty
        }
      } else if (cartItem.userAssortment?.items) {
        // Kullanıcı asortisi
        for (const uai of cartItem.userAssortment.items) {
          const qty = uai.quantity * cartItem.quantity
          sizeQuantities[uai.sizeUS] = qty
          itemQuantity += qty
        }
      } else {
        // Asorti yoksa sadece quantity
        itemQuantity = cartItem.quantity
      }

      const itemTotalPrice = new Decimal(unitPrice.toString()).mul(itemQuantity)
      totalAmount = totalAmount.add(itemTotalPrice)
      totalQuantity += itemQuantity

      orderItems.push({
        productId: cartItem.productId,
        locationId: cartItem.locationId,
        assortmentId: cartItem.assortmentId,
        userAssortmentId: cartItem.userAssortmentId,
        quantity: cartItem.quantity,
        sizeQuantities: JSON.stringify(sizeQuantities),
        unitPrice: new Decimal(unitPrice.toString()),
        totalPrice: itemTotalPrice,
      })
    }

    // Sipariş oluştur
    const order = await prisma.order.create({
      data: {
        userId: session.user.id,
        seasonId: session.seasonId,
        customerId: orderCustomer.id,
        status: "Beklemede",
        totalAmount,
        totalQuantity,
        description: description || null,
        contractApproved: contractApproved || false,
        items: {
          create: orderItems,
        },
      },
      include: {
        customer: true,
        season: true,
        items: {
          include: {
            product: true,
            location: true,
            assortment: {
              include: {
                items: true,
              },
            },
            userAssortment: {
              include: {
                items: true,
              },
            },
          },
        },
      },
    })

    // Sepeti temizle (sipariş oluşturulduktan sonra)
    await prisma.cart.delete({
      where: {
        id: cart.id,
      },
    })

    return NextResponse.json(order, { status: 201 })
  } catch (error: any) {
    console.error("Sipariş oluşturma hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
