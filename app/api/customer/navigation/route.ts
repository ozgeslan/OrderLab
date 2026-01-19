import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/navigation - Gender ve product group navigasyon yapısını getir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (!session.seasonId) {
      return NextResponse.json({ error: "Sezon seçilmedi" }, { status: 400 })
    }

    // Kullanıcının yetki bilgilerini al
    let userProductGroups: string[] | null = null
    let userGenders: string[] | null = null

    if (session.user.role === "customer") {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { productGroups: true, genders: true },
      })

      if (user?.productGroups) {
        try {
          userProductGroups = JSON.parse(user.productGroups)
        } catch (e) {
          console.error("ProductGroups parse hatası:", e)
        }
      }

      if (user?.genders) {
        try {
          userGenders = JSON.parse(user.genders)
        } catch (e) {
          console.error("Genders parse hatası:", e)
        }
      }
    }

    // Kullanıcının erişebildiği ürünleri al (segment bazlı)
    let productsQuery: any = {
      where: {
        status: "Aktif",
        seasonId: session.seasonId,
      },
      select: {
        gender: true,
        productGroup: true,
        sub1: true,
        sub2: true,
      },
    }

    // Customer rolü için segment kontrolü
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

      const authorizedSegmentIds = new Set<string>()
      userCustomers.forEach((uc) => {
        uc.customer.customerSegments.forEach((cs) => {
          authorizedSegmentIds.add(cs.segmentId)
        })
      })

      if (authorizedSegmentIds.size > 0) {
        const productSegments = await prisma.productSegment.findMany({
          where: {
            segmentId: { in: Array.from(authorizedSegmentIds) },
            seasonId: session.seasonId,
          },
          select: {
            productId: true,
          },
        })

        const authorizedProductIds = new Set(productSegments.map((ps) => ps.productId))
        if (authorizedProductIds.size > 0) {
          productsQuery.where.id = { in: Array.from(authorizedProductIds) }
        } else {
          // Hiç yetkili ürün yoksa boş döndür
          return NextResponse.json({ navigation: {} })
        }
      } else {
        // Hiç yetkili segment yoksa boş döndür
        return NextResponse.json({ navigation: {} })
      }
    }

    // Ürünleri getir
    const products = await prisma.product.findMany(productsQuery)

    // Product Group ve Gender yetki kontrolü
    let filteredProducts = products
    if (session.user.role === "customer") {
      if (userProductGroups && userProductGroups.length > 0) {
        filteredProducts = filteredProducts.filter(
          (p) => p.productGroup && userProductGroups!.includes(p.productGroup)
        )
      }
      if (userGenders && userGenders.length > 0) {
        filteredProducts = filteredProducts.filter(
          (p) => p.gender && userGenders!.includes(p.gender)
        )
      }
    }

    // Gender bazında grupla
    const navigation: Record<
      string,
      {
        productGroups: Record<
          string,
          {
            sub1: string[]
            sub2: string[]
          }
        >
      }
    > = {}

    for (const product of filteredProducts) {
      const gender = product.gender || "UNISEX"
      const productGroup = product.productGroup

      if (!productGroup) continue

      if (!navigation[gender]) {
        navigation[gender] = { productGroups: {} }
      }

      if (!navigation[gender].productGroups[productGroup]) {
        navigation[gender].productGroups[productGroup] = {
          sub1: [],
          sub2: [],
        }
      }

      if (product.sub1 && !navigation[gender].productGroups[productGroup].sub1.includes(product.sub1)) {
        navigation[gender].productGroups[productGroup].sub1.push(product.sub1)
      }

      if (product.sub2 && !navigation[gender].productGroups[productGroup].sub2.includes(product.sub2)) {
        navigation[gender].productGroups[productGroup].sub2.push(product.sub2)
      }
    }

    // Sub1 ve sub2'leri sırala
    for (const gender in navigation) {
      for (const productGroup in navigation[gender].productGroups) {
        navigation[gender].productGroups[productGroup].sub1.sort()
        navigation[gender].productGroups[productGroup].sub2.sort()
      }
    }

    // Gender'ları sırala (KIDS, MEN, UNISEX, WOMEN)
    const genderOrder = ["KIDS", "MEN", "UNISEX", "WOMEN"]
    const sortedNavigation: typeof navigation = {}
    for (const gender of genderOrder) {
      if (navigation[gender]) {
        sortedNavigation[gender] = navigation[gender]
      }
    }
    // Diğer gender'ları da ekle
    for (const gender in navigation) {
      if (!genderOrder.includes(gender)) {
        sortedNavigation[gender] = navigation[gender]
      }
    }

    return NextResponse.json({
      navigation: sortedNavigation,
    })
  } catch (error: any) {
    console.error("Navigasyon yapısı getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
