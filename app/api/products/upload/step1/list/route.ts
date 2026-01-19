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

    // Raw SQL ile FeatureDictionary kayıtlarını getir
    const records = await prisma.$queryRawUnsafe<Array<{
      id: string
      name: string
      attribute: string
      description: string | null
      createdAt: string
      updatedAt: string
    }>>(
      `SELECT id, name, attribute, description, createdAt, updatedAt FROM feature_dictionary ORDER BY name, attribute`
    )

    return NextResponse.json(records)
  } catch (error: any) {
    console.error("FeatureDictionary list error:", error)
    return NextResponse.json(
      { error: error.message || "Kayıtlar getirilirken bir hata oluştu" },
      { status: 500 }
    )
  }
}
