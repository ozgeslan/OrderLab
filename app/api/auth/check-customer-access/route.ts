import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// GET /api/auth/check-customer-access - Kullanıcının bayi paneli yetkisi var mı kontrol et
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || !session.user) {
      return NextResponse.json({ hasAccess: false }, { status: 401 })
    }

    // Kullanıcının yetkili carileri var mı kontrol et
    const userCustomers = await prisma.userCustomer.findFirst({
      where: {
        userId: session.user.id,
        authorization: true,
      },
    })

    return NextResponse.json({ 
      hasAccess: !!userCustomers,
      userRole: session.user.role 
    })
  } catch (error: any) {
    console.error("Customer access check error:", error)
    return NextResponse.json({ hasAccess: false }, { status: 500 })
  }
}
