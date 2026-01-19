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

    const userCustomers = await prisma.userCustomer.findMany({
      where: { userId: params.id },
      include: {
        customer: true,
      },
    })

    return NextResponse.json(userCustomers)
  } catch (error) {
    console.error("Kullanıcı carileri hatası:", error)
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
    const { customerId, authorization } = body

    if (!customerId) {
      return NextResponse.json({ error: "Cari ID zorunludur" }, { status: 400 })
    }

    const userCustomer = await prisma.userCustomer.upsert({
      where: {
        userId_customerId: {
          userId: params.id,
          customerId,
        },
      },
      update: {
        authorization: authorization !== undefined ? authorization : false,
      },
      create: {
        userId: params.id,
        customerId,
        authorization: authorization !== undefined ? authorization : false,
      },
      include: {
        customer: true,
      },
    })

    return NextResponse.json(userCustomer)
  } catch (error) {
    console.error("Kullanıcı cari yetkilendirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
