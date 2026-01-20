import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/customers - Kullanıcının yetkili carilerini getir
// Query parametreleri:
//   - productId (opsiyonel): Ürün ID'si. Verilirse sadece bu ürünün segment'leri ile eşleşen lokasyonlar döndürülür
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const productId = searchParams.get("productId")

    const userCustomers = await prisma.userCustomer.findMany({
      where: {
        userId: session.user.id,
        authorization: true,
      },
      include: {
        customer: true,
      },
    })

    let customers = userCustomers.map((uc) => uc.customer)

    // Eğer productId verilmişse, segment bazlı filtreleme yap
    if (productId && session.seasonId) {
      // Ürünün segment'lerini al
      const productSegments = await prisma.productSegment.findMany({
        where: {
          productId: productId,
          seasonId: session.seasonId,
        },
        select: {
          segmentId: true,
        },
      })

      const productSegmentIds = new Set(productSegments.map((ps) => ps.segmentId))

      // Eğer ürünün segment'i yoksa, tüm lokasyonları döndür
      if (productSegmentIds.size === 0) {
        return NextResponse.json(customers)
      }

      // Tüm customer'ların segment'lerini batch olarak al
      const customerIds = customers.map((c) => c.id)
      const customerSegments = await prisma.customerSegment.findMany({
        where: {
          customerId: { in: customerIds },
        },
        select: {
          customerId: true,
          segmentId: true,
        },
      })

      // Her customer için segment'lerini grupla
      const customerSegmentMap = new Map<string, Set<string>>()
      for (const cs of customerSegments) {
        if (!customerSegmentMap.has(cs.customerId)) {
          customerSegmentMap.set(cs.customerId, new Set())
        }
        customerSegmentMap.get(cs.customerId)!.add(cs.segmentId)
      }

      // Sadece en az bir segment eşleşen customer'ları filtrele
      customers = customers.filter((customer) => {
        const customerSegmentIds = customerSegmentMap.get(customer.id)
        if (!customerSegmentIds || customerSegmentIds.size === 0) {
          return false // Segment'i olmayan customer'lar filtrelenir
        }
        // En az bir segment eşleşmeli
        return Array.from(customerSegmentIds).some((id) => productSegmentIds.has(id))
      })
    }

    return NextResponse.json(customers)
  } catch (error: any) {
    console.error("Cari listesi getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
