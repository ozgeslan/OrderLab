import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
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
    const previewRows: any[] = []

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const name = row["Name"] || row["name"]
      const attribute = row["Attribute"] || row["attribute"]
      const description = row["Description"] || row["description"]

      const rowErrors: string[] = []

      // Name validasyonu
      if (!name || !name.toString().trim()) {
        rowErrors.push("Name alanı boş olamaz")
      } else {
        const trimmedName = name.toString().trim().toUpperCase()
        if (!VALID_FEATURE_NAMES.includes(trimmedName)) {
          rowErrors.push(`Name sadece ${VALID_FEATURE_NAMES.join(", ")} değerlerinden biri olabilir`)
        }
      }

      // Attribute validasyonu
      if (!attribute || !attribute.toString().trim()) {
        rowErrors.push("Attribute alanı boş olamaz")
      }

      const isValid = rowErrors.length === 0
      const errorMessage = rowErrors.join("; ")

      if (!isValid) {
        errors.push({ row: i + 2, message: errorMessage })
      }

      previewRows.push({
        row: i + 2,
        name: name?.toString().trim() || "",
        attribute: attribute?.toString().trim() || "",
        description: description?.toString().trim() || "",
        isValid,
        error: errorMessage || null,
      })
    }

    return NextResponse.json({
      preview: previewRows,
      errors,
      validCount: previewRows.filter((r) => r.isValid).length,
      invalidCount: errors.length,
    })
  } catch (error: any) {
    console.error("Step 1 validation error:", error)
    return NextResponse.json(
      { error: error.message || "Validasyon sırasında bir hata oluştu" },
      { status: 500 }
    )
  }
}
