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
    const results: any[] = []

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const mainCustomerCode = row["Ana Cari Kodu"] || row["mainCustomerCode"] || row["Main Customer Code"]
      const locationCode = row["Lokasyon Kodu"] || row["locationCode"] || row["Location Code"] || ""
      const segmentStr = row["Segment"] || row["segment"] || ""

      // Validasyon
      if (!mainCustomerCode || !mainCustomerCode.toString().trim()) {
        errors.push({ row: i + 2, message: "Ana Cari Kodu boş olamaz" })
        continue
      }

      const trimmedMainCode = mainCustomerCode.toString().trim()
      const trimmedLocationCode = locationCode ? locationCode.toString().trim() : ""
      const customerKey = trimmedLocationCode ? `${trimmedMainCode}|${trimmedLocationCode}` : trimmedMainCode

      const customer = customerMap.get(customerKey)
      if (!customer) {
        errors.push({
          row: i + 2,
          message: `Cari bulunamadı: ${trimmedMainCode}${trimmedLocationCode ? ` - ${trimmedLocationCode}` : ""}`,
        })
        continue
      }

      // Segmentleri parse et
      const segmentNames = segmentStr
        .toString()
        .split(",")
        .map((s: string) => s.trim())
        .filter((s: string) => s.length > 0)

      const segmentIds: string[] = []
      for (const segmentName of segmentNames) {
        const segmentId = segmentMap.get(segmentName)
        if (!segmentId) {
          errors.push({ row: i + 2, message: `Segment bulunamadı: ${segmentName}` })
          break
        }
        segmentIds.push(segmentId)
      }

      if (errors.some((e) => e.row === i + 2)) {
        continue
      }

      // Mevcut segmentleri kaldır ve yeni segmentleri ekle
      try {
        await prisma.customerSegment.deleteMany({
          where: { customerId: customer.id },
        })

        if (segmentIds.length > 0) {
          await prisma.customerSegment.createMany({
            data: segmentIds.map((segmentId) => ({
              customerId: customer.id,
              segmentId,
            })),
            skipDuplicates: true,
          })
        }
      } catch (error: any) {
        // Raw SQL fallback (PostgreSQL formatı)
        await prisma.$executeRawUnsafe(`DELETE FROM customer_segments WHERE "customerId" = $1`, customer.id)

        if (segmentIds.length > 0) {
          for (const segmentId of segmentIds) {
            const id = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`
            await prisma.$executeRawUnsafe(
              `INSERT INTO customer_segments (id, "customerId", "segmentId", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING`,
              id,
              customer.id,
              segmentId,
              new Date(),
              new Date()
            )
          }
        }
      }

      results.push({
        customerId: customer.id,
        mainCustomerCode: trimmedMainCode,
        locationCode: trimmedLocationCode || null,
        segments: segmentNames,
      })
    }

    // TODO: Sepet ve sipariş temizleme işlemi burada yapılacak

    return NextResponse.json({
      results,
      errors,
      success: errors.length === 0,
    })
  } catch (error: any) {
    console.error("Toplu segment güncelleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: process.env.NODE_ENV === "development" ? error.message : undefined },
      { status: 500 }
    )
  }
}
