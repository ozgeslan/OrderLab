import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// Mock data - Nebim entegrasyonu sonra eklenecek
// Buraya eklemek istediğiniz mock verileri ekleyin
const MOCK_CUSTOMERS: Array<{
  mainCustomerCode: string
  mainCustomerName: string
  locationCode: string | null
  locationName: string | null
  customerCategory: string | null
}> = [
  // Örnek format:
  // { mainCustomerCode: "CARI001", mainCustomerName: "Örnek Cari Adı", locationCode: null, locationName: "Ana Cari", customerCategory: null },
]

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { email, roleId } = body

    if (!email || !email.trim()) {
      return NextResponse.json({ error: "Mail adresi zorunludur" }, { status: 400 })
    }

    // Kullanıcıyı bul (yeni kullanıcı oluşturma sırasında henüz veritabanında olmayabilir)
    // Bu durumda, request body'den rol ID'sini al
    let roleName = ""
    
    const user = await prisma.user.findUnique({
      where: { email: email.trim() },
      include: { roleRelation: true },
    })

    if (user) {
      // Kullanıcı varsa rolünü al
      roleName = user.roleRelation?.name || ""
    } else if (roleId) {
      // Kullanıcı yoksa (yeni oluşturuluyor), request body'den rol ID'sini al
      const role = await prisma.role.findUnique({
        where: { id: roleId },
      })
      roleName = role?.name || ""
    }

    // Rol kontrolü - Sadece Satış Yöneticisi veya Satış Müdürü için
    if (roleName !== "Satış Yöneticisi" && roleName !== "Satış Müdürü") {
      return NextResponse.json({ 
        error: "Bu işlem sadece Satış Yöneticisi ve Satış Müdürü rolleri için kullanılabilir" 
      }, { status: 400 })
    }

    // TODO: Nebim entegrasyonu burada yapılacak
    // Şimdilik mock data döndürüyoruz
    
    // Mock carileri veritabanına ekle veya mevcut olanları getir
    const customers = []
    for (const mockCustomer of MOCK_CUSTOMERS) {
      let customer = await prisma.customer.findFirst({
        where: {
          mainCustomerCode: mockCustomer.mainCustomerCode,
          locationCode: mockCustomer.locationCode || null,
        },
      })

      if (!customer) {
        customer = await prisma.customer.create({
          data: {
            mainCustomerCode: mockCustomer.mainCustomerCode,
            mainCustomerName: mockCustomer.mainCustomerName,
            locationCode: mockCustomer.locationCode,
            locationName: mockCustomer.locationName,
            customerCategory: mockCustomer.customerCategory,
          },
        })
      }

      customers.push(customer)
    }

    return NextResponse.json(customers)
  } catch (error) {
    console.error("Cari getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
