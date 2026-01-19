import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { createLog } from "@/lib/log"
import * as XLSX from "xlsx"

const VALID_FEATURE_NAMES = ["PACE", "DISTANCE", "SURFACE", "RUNNER"]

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

    const errors: { row: number; message: string }[] = []
    let savedCount = 0

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const name = row["Name"] || row["name"]
      const attribute = row["Attribute"] || row["attribute"]
      const description = row["Description"] || row["description"]

      // Validasyon
      if (!name || !name.toString().trim()) {
        errors.push({ row: i + 2, message: "Name alanı boş olamaz" })
        continue
      }

      const trimmedName = name.toString().trim().toUpperCase()
      if (!VALID_FEATURE_NAMES.includes(trimmedName)) {
        errors.push({
          row: i + 2,
          message: `Name sadece ${VALID_FEATURE_NAMES.join(", ")} değerlerinden biri olabilir`,
        })
        continue
      }

      if (!attribute || !attribute.toString().trim()) {
        errors.push({ row: i + 2, message: "Attribute alanı boş olamaz" })
        continue
      }

      const trimmedAttribute = attribute.toString().trim()
      const trimmedDescription = description?.toString().trim() || null

      try {
        // Raw SQL kullanarak upsert (Prisma generate çalışmamış olabilir)
        // Önce mevcut kaydı kontrol et
        const existing = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT id FROM feature_dictionary WHERE name = ? AND attribute = ? LIMIT 1`,
          trimmedName,
          trimmedAttribute
        )

        const now = new Date().toISOString()

        if (existing && existing.length > 0) {
          // Güncelle
          await prisma.$executeRawUnsafe(
            `UPDATE feature_dictionary SET description = ?, updatedAt = ? WHERE id = ?`,
            trimmedDescription,
            now,
            existing[0].id
          )
        } else {
          // Yeni kayıt oluştur
          const id = `fd_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`
          await prisma.$executeRawUnsafe(
            `INSERT INTO feature_dictionary (id, name, attribute, description, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
            id,
            trimmedName,
            trimmedAttribute,
            trimmedDescription,
            now,
            now
          )
        }

        savedCount++
      } catch (error: any) {
        console.error(`Row ${i + 2} save error:`, error)
        console.error("Error code:", error.code)
        console.error("Error message:", error.message)
        console.error("Error stack:", error.stack)
        errors.push({
          row: i + 2,
          message: error.message || "Kayıt sırasında bir hata oluştu",
        })
      }
    }

    // Log kaydı
    await createLog({
      userId: session.user.id,
      userName: session.user.name || session.user.email,
      userEmail: session.user.email,
      action: "upload_feature_dictionary",
      entity: "FeatureDictionary",
      description: `${savedCount} adet özellik sözlüğü kaydı yüklendi`,
      path: "/api/products/upload/step1",
      method: "POST",
    })

    return NextResponse.json({
      success: true,
      savedCount,
      errorCount: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error: any) {
    console.error("Step 1 save error:", error)
    return NextResponse.json(
      { error: error.message || "Kayıt sırasında bir hata oluştu" },
      { status: 500 }
    )
  }
}
