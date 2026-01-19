import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const seasonId = searchParams.get("seasonId") || session.seasonId

    const where: any = {}
    if (seasonId) {
      where.seasonId = seasonId
    }

    const productAssortments = await prisma.productAssortment.findMany({
      where,
      include: {
        product: true,
        assortment: {
          include: {
            items: true,
          },
        },
        season: true,
      },
      orderBy: {
        product: {
          code: "asc",
        },
      },
    })

    // Excel formatında export
    const data = [
      ["Ürün Kodu", "Ürün Adı", "Asorti Kodu"],
      ...productAssortments.map((pa) => [
        pa.product.code,
        pa.product.name,
        pa.assortment.code,
      ]),
    ]

    const worksheet = XLSX.utils.aoa_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ürün-Asorti Dağılım")

    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="urun-asorti-dagilim.xlsx"',
      },
    })
  } catch (error) {
    console.error("Export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
