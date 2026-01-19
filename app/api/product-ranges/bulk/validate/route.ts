import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

interface PreviewRow {
  row: number
  productCode: string
  rangeCode: string
  isValid: boolean
  error: string | null
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return NextResponse.json({ error: "Dosya bulunamadı" }, { status: 400 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer, { type: "buffer" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" })

    // Başlık satırını atla
    const rows = data.slice(1) as any[][]

    // Tüm ürünleri ve aralıkları getir
    const [allProducts, allRanges] = await Promise.all([
      prisma.product.findMany({
        select: { id: true, code: true },
      }),
      prisma.range.findMany({
        where: { status: "Aktif" },
        select: { id: true, name: true },
      }),
    ])

    const productMap = new Map(allProducts.map((p) => [p.code, p.id]))
    const rangeMap = new Map(allRanges.map((r) => [r.name, r.id]))

    const preview: PreviewRow[] = []

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNumber = i + 2

      const productCode = row[0]?.toString().trim() || ""
      const rangeCode = row[1]?.toString().trim() || ""

      const errors: string[] = []

      // Ürün kodu kontrolü
      if (!productCode) {
        errors.push("Ürün kodu boş olamaz")
      } else if (!productMap.has(productCode)) {
        errors.push(`Ürün kodu '${productCode}' bulunamadı`)
      }

      // Aralık kontrolü
      if (!rangeCode) {
        errors.push("Aralık kodu boş olamaz")
      } else if (!rangeMap.has(rangeCode)) {
        errors.push(`Aralık kodu '${rangeCode}' bulunamadı`)
      }

      preview.push({
        row: rowNumber,
        productCode,
        rangeCode,
        isValid: errors.length === 0,
        error: errors.length > 0 ? errors.join("; ") : null,
      })
    }

    return NextResponse.json({ preview })
  } catch (error: any) {
    console.error("Validasyon hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
