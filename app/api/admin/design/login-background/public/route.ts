import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    // Public endpoint - authentication gerekmez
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
    // Hata durumunda null döndür, sayfa yine de yüklensin
    return NextResponse.json({ imageUrl: null })
  }
}

