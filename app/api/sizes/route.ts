import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    // Sadece EU karşılığı olan US bedenleri getir - genel beden kavramı yok
    const sizeMappings = await prisma.sizeMapping.findMany({
      where: {
        sizeEU: { not: "" }
      },
      select: {
        sizeUS: true,
        sizeEU: true
      }
    })
    
    // US bedenleri çıkar ve tekrarları kaldır
    const usSizes = [...new Set(
      sizeMappings
        .filter(m => m.sizeEU && m.sizeEU.trim() !== "")
        .map(m => m.sizeUS.trim())
        .filter(Boolean)
    )].sort()
    
    // Sadece sizeMapping'de EU karşılığı olan bedenler döndürülür
    return NextResponse.json(usSizes)
  } catch (error) {
    console.error("Beden listesi hatası:", error)
    return NextResponse.json([])
  }
}
