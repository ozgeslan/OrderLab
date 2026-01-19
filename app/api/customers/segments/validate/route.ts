import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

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

    // Excel dosyasını parse et
    const buffer = await file.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: "buffer" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const data = XLSX.utils.sheet_to_json(worksheet) as any[]

    // Mevcut carileri ve segmentleri yükle
    const customers = await prisma.customer.findMany()
    const customerMap = new Map<string, any>()
    customers.forEach((c) => {
      const key = c.locationCode ? `${c.mainCustomerCode}|${c.locationCode}` : c.mainCustomerCode
      customerMap.set(key, c)
    })

    let segments: any[] = []
    try {
      segments = await prisma.segment.findMany({ where: { status: "Aktif" } })
    } catch (error: any) {
      // Raw SQL fallback
      segments = await prisma.$queryRawUnsafe(`SELECT * FROM segments WHERE status = 'Aktif'`) as any[]
    }
    
    const segmentMap = new Map<string, string>()
    segments.forEach((s) => {
      segmentMap.set(s.name, s.id)
    })

    const errors: { row: number; message: string }[] = []
    const previewRows: any[] = []

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const mainCustomerCode = row["Ana Cari Kodu"] || row["mainCustomerCode"] || row["Main Customer Code"]
      const locationCode = row["Lokasyon Kodu"] || row["locationCode"] || row["Location Code"] || ""
      const segmentStr = row["Segment"] || row["segment"] || ""

      let isValid = true
      let error: string | null = null

      // Validasyonlar
      if (!mainCustomerCode || !mainCustomerCode.toString().trim()) {
        isValid = false
        error = "Ana Cari Kodu boş olamaz"
      } else {
        const trimmedMainCode = mainCustomerCode.toString().trim()
        const trimmedLocationCode = locationCode ? locationCode.toString().trim() : ""
        const customerKey = trimmedLocationCode ? `${trimmedMainCode}|${trimmedLocationCode}` : trimmedMainCode

        // Cari kontrolü
        if (!customerMap.has(customerKey)) {
          isValid = false
          error = `Cari bulunamadı: ${trimmedMainCode}${trimmedLocationCode ? ` - ${trimmedLocationCode}` : ""}`
        }

        // Segment kontrolü
        if (isValid && segmentStr) {
          const segmentNames = segmentStr
            .toString()
            .split(",")
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0)

          for (const segmentName of segmentNames) {
            if (!segmentMap.has(segmentName)) {
              isValid = false
              error = `Segment bulunamadı: ${segmentName}`
              break
            }
          }
        }
      }

      if (!isValid && error) {
        errors.push({ row: i + 2, message: error })
      }

      previewRows.push({
        row: i + 2,
        mainCustomerCode: mainCustomerCode?.toString().trim() || "",
        locationCode: locationCode?.toString().trim() || "-",
        segment: segmentStr?.toString().trim() || "",
        isValid,
        error,
      })
    }

    return NextResponse.json({
      preview: previewRows,
      errors,
      valid: errors.length === 0,
    })
  } catch (error: any) {
    console.error("Validasyon hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
