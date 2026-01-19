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
    const format = searchParams.get("format") || "excel"
    const seasonId = searchParams.get("seasonId")

    const where: any = {}
    if (seasonId) {
      where.seasonId = seasonId
    }

    const productRanges = await prisma.productRange.findMany({
      where,
      include: {
        product: true,
        range: true,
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
      ["Ürün Kodu", "Ürün Adı", "Aralık"],
      ...productRanges.map((pr) => [
        pr.product.code,
        pr.product.name,
        pr.range.name,
      ]),
    ]

    const worksheet = XLSX.utils.aoa_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ürün-Aralık Dağılım")

    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="urun-aralik-dagilim.xlsx"',
      },
    })
  } catch (error) {
    console.error("Export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
