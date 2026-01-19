import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: params.id },
      include: {
        roleRelation: true,
        userCustomers: {
          include: {
            customer: true,
          },
        },
      },
    })

    if (!user) {
      return NextResponse.json({ error: "Kullanıcı bulunamadı" }, { status: 404 })
    }

    return NextResponse.json(user)
  } catch (error) {
    console.error("Kullanıcı detay hatası:", error)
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
    const { 
      name, 
      email, 
      password, 
      roleId, 
      status, 
      isHeadOfficeStaff, 
      productGroups, 
      genders,
      customers 
    } = body

    // Validasyonlar
    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Kullanıcı adı zorunludur" }, { status: 400 })
    }

    if (!email || !email.trim()) {
      return NextResponse.json({ error: "Mail adresi zorunludur" }, { status: 400 })
    }

    // Email format kontrolü
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json({ error: "Geçerli bir mail adresi giriniz" }, { status: 400 })
    }

    if (!password || !password.trim()) {
      return NextResponse.json({ error: "Şifre zorunludur" }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: "Şifre en az 6 karakter olmalıdır" }, { status: 400 })
    }

    if (!roleId) {
      return NextResponse.json({ error: "Kullanıcı rolü zorunludur" }, { status: 400 })
    }

    // Aynı email kontrolü (kendisi hariç)
    const existingEmail = await prisma.user.findFirst({
      where: {
        email: email.trim(),
        id: { not: params.id },
      },
    })

    if (existingEmail) {
      return NextResponse.json({ error: "Bu mail adresi zaten kullanılıyor" }, { status: 400 })
    }

    // Aynı kullanıcı adı kontrolü (kendisi hariç)
    const existingName = await prisma.user.findFirst({
      where: {
        name: name.trim(),
        id: { not: params.id },
      },
    })

    if (existingName) {
      return NextResponse.json({ error: "Bu kullanıcı adı zaten kullanılıyor" }, { status: 400 })
    }

    // Şifreyi hashle
    const hashedPassword = await bcrypt.hash(password, 10)

    // Mevcut userCustomers'ı sil
    await prisma.userCustomer.deleteMany({
      where: { userId: params.id },
    })

    // Kullanıcıyı güncelle
    const user = await prisma.user.update({
      where: { id: params.id },
      data: {
        name: name.trim(),
        email: email.trim(),
        password: hashedPassword,
        roleId,
        status: status || "Aktif",
        isHeadOfficeStaff: isHeadOfficeStaff || false,
        productGroups: productGroups && Array.isArray(productGroups) && productGroups.length > 0 ? JSON.stringify(productGroups) : null,
        genders: genders && Array.isArray(genders) && genders.length > 0 ? JSON.stringify(genders) : null,
        userCustomers: customers && Array.isArray(customers) && customers.length > 0 ? {
          create: customers.map((customer: any) => ({
            customerId: customer.customerId,
            authorization: customer.authorization || false,
          })),
        } : undefined,
      },
      include: {
        roleRelation: true,
        userCustomers: {
          include: {
            customer: true,
          },
        },
      },
    })

    return NextResponse.json(user)
  } catch (error: any) {
    console.error("Kullanıcı güncelleme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu mail adresi zaten kullanılıyor" }, { status: 400 })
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

    await prisma.user.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ message: "Kullanıcı silindi" })
  } catch (error) {
    console.error("Kullanıcı silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
