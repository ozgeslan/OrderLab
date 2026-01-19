import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const search = searchParams.get("search")
    const role = searchParams.get("role")
    const status = searchParams.get("status")
    const page = parseInt(searchParams.get("page") || "1")
    const pageSize = parseInt(searchParams.get("pageSize") || "10")

    const where: any = {}
    
    if (role && role !== "all") {
      where.roleId = role
    }
    
    if (status && status !== "all") {
      where.status = status
    }

    // Tüm kullanıcıları çek (filtreleme client-side yapılacak)
    let allUsers = await prisma.user.findMany({
      where,
      include: {
        roleRelation: true,
        userCustomers: {
          include: {
            customer: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    })

    // Search filtresi client-side
    if (search) {
      const searchLower = search.toLowerCase()
      allUsers = allUsers.filter((user) => {
        const nameMatch = user.name?.toLowerCase().includes(searchLower) || false
        const emailMatch = user.email.toLowerCase().includes(searchLower)
        return nameMatch || emailMatch
      })
    }

    // Toplam sayı
    const total = allUsers.length

    // Sayfalama
    const users = allUsers.slice((page - 1) * pageSize, page * pageSize)

    return NextResponse.json({
      users,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    })
  } catch (error: any) {
    console.error("Kullanıcı listesi hatası:", error)
    console.error("Error details:", error.message, error.stack)
    return NextResponse.json(
      { 
        error: "Internal server error", 
        details: process.env.NODE_ENV === "development" ? error.message : undefined 
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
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

    if (!roleId || !roleId.trim()) {
      return NextResponse.json({ error: "Kullanıcı rolü zorunludur" }, { status: 400 })
    }

    // Rolün var olup olmadığını kontrol et
    const roleExists = await prisma.role.findUnique({
      where: { id: roleId },
    })

    if (!roleExists) {
      return NextResponse.json({ error: "Seçilen rol bulunamadı" }, { status: 400 })
    }

    // Aynı email kontrolü
    const existingEmail = await prisma.user.findUnique({
      where: { email: email.trim() },
    })

    if (existingEmail) {
      return NextResponse.json({ error: "Bu mail adresi zaten kullanılıyor" }, { status: 400 })
    }

    // Aynı kullanıcı adı kontrolü
    const existingName = await prisma.user.findFirst({
      where: { name: name.trim() },
    })

    if (existingName) {
      return NextResponse.json({ error: "Bu kullanıcı adı zaten kullanılıyor" }, { status: 400 })
    }

    // Şifreyi hashle
    const hashedPassword = await bcrypt.hash(password, 10)

    // Kullanıcı oluştur
    const user = await prisma.user.create({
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
          create: customers.map((customer: any) => {
            if (!customer.customerId) {
              throw new Error("Cari ID bulunamadı")
            }
            return {
              customerId: customer.customerId,
              authorization: customer.authorization || false,
            }
          }),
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

    return NextResponse.json(user, { status: 201 })
  } catch (error: any) {
    console.error("Kullanıcı oluşturma hatası:", error)
    console.error("Hata detayları:", {
      message: error.message,
      code: error.code,
      meta: error.meta,
      stack: error.stack,
    })
    
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Bu mail adresi zaten kullanılıyor" }, { status: 400 })
    }
    
    if (error.code === "P2003") {
      return NextResponse.json({ error: "Seçilen rol bulunamadı" }, { status: 400 })
    }
    
    // Daha detaylı hata mesajı
    const errorMessage = error.message || "Kullanıcı oluşturulurken bir hata oluştu"
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}
