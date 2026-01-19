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

    const mappings = []
    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      // Excel'den gelen sütun isimlerini kontrol et
      const gender = row["Gender"] || row["gender"] || row["GENDER"]
      const sizeUS = row["DimUS"] || row["dimUS"] || row["DIMUS"] || row["SizeUS"] || row["sizeUS"]
      const sizeEU = row["DimEU"] || row["dimEU"] || row["DIMEU"] || row["SizeEU"] || row["sizeEU"]

      if (gender && sizeUS && sizeEU) {
        // Gender değerlerini normalize et (eski formatları yeni formata çevir)
        let genderStr = gender.toString().trim()
        if (genderStr === "Erkek") genderStr = "Men"
        if (genderStr === "Kadın") genderStr = "Women"
        
        const sizeUSStr = sizeUS.toString().trim()
        const sizeEUStr = sizeEU.toString().trim()

        // Mevcut mapping'i kontrol et
        const existing = await prisma.sizeMapping.findFirst({
          where: {
            gender: genderStr,
            sizeUS: sizeUSStr,
          },
        })

        if (existing) {
          await prisma.sizeMapping.update({
            where: { id: existing.id },
            data: { sizeEU: sizeEUStr },
          })
        } else {
          await prisma.sizeMapping.create({
            data: {
              gender: genderStr,
              sizeUS: sizeUSStr,
              sizeEU: sizeEUStr,
            },
          })
        }

        mappings.push({ gender: genderStr, sizeUS: sizeUSStr, sizeEU: sizeEUStr })
      }
    }

    return NextResponse.json({
      message: `${mappings.length} beden eşleştirmesi başarıyla yüklendi`,
      mappings,
    })
  } catch (error: any) {
    console.error("Beden eşleştirme hatası:", error)
    if (error.code === "P2002") {
      return NextResponse.json({ error: "Aynı gender ve sizeUS kombinasyonu zaten mevcut" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const mappings = await prisma.sizeMapping.findMany({
      orderBy: [
        { gender: "asc" },
        { sizeUS: "asc" },
      ],
    })

    return NextResponse.json(mappings)
  } catch (error) {
    console.error("Beden eşleştirme listesi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await prisma.sizeMapping.deleteMany({})

    return NextResponse.json({
      message: `${result.count} beden eşleştirmesi silindi`,
      count: result.count,
    })
  } catch (error) {
    console.error("Beden eşleştirme silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
