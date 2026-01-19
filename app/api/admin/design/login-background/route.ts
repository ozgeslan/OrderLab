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

    const background = await prisma.loginBackground.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    })

    if (!background) {
      return NextResponse.json({ imageUrl: null })
    }

    return NextResponse.json(background)
  } catch (error: any) {
    console.error("Arka plan yükleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

