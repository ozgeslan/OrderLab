import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/customer/customers - Kullanıcının yetkili carilerini getir
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userCustomers = await prisma.userCustomer.findMany({
      where: {
        userId: session.user.id,
        authorization: true,
      },
      include: {
        customer: true,
      },
    })

    const customers = userCustomers.map((uc) => uc.customer)

    return NextResponse.json(customers)
  } catch (error: any) {
    console.error("Cari listesi getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
