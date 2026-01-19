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
    const search = searchParams.get("search")
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10000") // Varsayılan olarak tümünü getir

    const where: any = {}

    // Arama filtresi
    if (search) {
      where.OR = [
        { mainCustomerCode: { contains: search } },
        { mainCustomerName: { contains: search } },
        { locationCode: { contains: search } },
        { locationName: { contains: search } },
      ]
    }

    // Tüm carileri getir
    const customers = await prisma.customer.findMany({
      where,
      orderBy: [
        { mainCustomerCode: "asc" },
        { locationCode: "asc" },
      ],
      skip: (page - 1) * pageSize,
      take: pageSize,
    })

    const total = await prisma.customer.count({ where })

    return NextResponse.json({
      customers,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    })
  } catch (error: any) {
    console.error("Cari listesi getirme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
