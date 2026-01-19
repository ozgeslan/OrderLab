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

    const searchParams = request.nextUrl.searchParams
    const format = searchParams.get("format") || "excel"
    const ids = searchParams.get("ids")?.split(",")
    const status = searchParams.get("status")

    const where: any = {}
    if (ids && ids.length > 0) {
      where.id = { in: ids }
    }
    if (status && status !== "all") {
      where.status = status
    }

    const assortments = await prisma.assortment.findMany({
      where,
      include: {
        items: true,
      },
      orderBy: {
        code: "asc",
      },
    })

    // Basit CSV formatında export (gerçek uygulamada Excel/PDF kütüphanesi kullanılmalı)
    let content = "Asorti Kodu,Statü,Beden US,Miktar\n"
    for (const assortment of assortments) {
      for (const item of assortment.items) {
        content += `${assortment.code},${assortment.status},${item.sizeUS},${item.quantity}\n`
      }
    }

    if (format === "pdf") {
      // PDF için basit bir HTML dönüşümü (gerçek uygulamada PDF kütüphanesi kullanılmalı)
      return new NextResponse(content, {
        headers: {
          "Content-Type": "text/plain",
          "Content-Disposition": `attachment; filename="asorti-listesi.txt"`,
        },
      })
    }

    return new NextResponse(content, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="asorti-listesi.csv"`,
      },
    })
  } catch (error) {
    console.error("Export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
