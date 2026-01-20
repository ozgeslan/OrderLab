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

    // Prisma ORM ile FeatureDictionary kayıtlarını getir
    const records = await prisma.featureDictionary.findMany({
      orderBy: [
        { name: "asc" },
        { attribute: "asc" }
      ]
    })

    return NextResponse.json(records)
  } catch (error: any) {
    console.error("FeatureDictionary list error:", error)
    console.error("Error stack:", error.stack)
    console.error("Error code:", error.code)
    
    // Daha detaylı hata mesajı
    const errorMessage = error.message || "Kayıtlar getirilirken bir hata oluştu"
    const errorDetails = {
      message: errorMessage,
      code: error.code,
      meta: error.meta,
    }
    
    return NextResponse.json(
      { 
        error: errorMessage,
        details: process.env.NODE_ENV === "development" ? errorDetails : undefined
      },
      { status: 500 }
    )
  }
}
