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

    // SizeMapping tablosundan unique gender değerlerini çek
    const sizeMappings = await prisma.sizeMapping.findMany({
      select: { gender: true },
      distinct: ['gender'],
    })

    // Gender değerlerini normalize et (Women, Men, Kids, Unisex)
    const genders = sizeMappings.map(m => m.gender).filter(Boolean)
    
    // Unique değerleri al
    const uniqueGenders = [...new Set(genders)]

    return NextResponse.json(uniqueGenders)
  } catch (error) {
    console.error("Cinsiyet listesi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
