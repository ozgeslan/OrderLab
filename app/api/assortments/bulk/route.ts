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

    const errors: { row: number; message: string }[] = []
    const validRows: any[] = []
    
    // Aynı asorti koduna ait farklı statüler kontrolü için
    const codeStatusMap = new Map<string, string>()

    // Tüm size mapping'leri önceden yükle (entegrasyon kontrolü için)
    const sizeMappings = await prisma.sizeMapping.findMany({
      select: { sizeUS: true },
    })
    const validSizeUS = new Set(sizeMappings.map((m) => m.sizeUS))

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const code = row["Asorti Kodu"] || row["Code"] || row["code"]
      const status = row["Statü"] || row["Status"] || row["status"]
      const sizeUS = row["Beden US"] || row["Size US"] || row["sizeUS"] || row["SizeUS"]
      const quantityStr = row["Miktar"] || row["Quantity"] || row["quantity"]

      // 1. Asorti kodu alanı boş bırakılmamalıdır ve başında/sonunda boşluklar kırpılmalıdır
      if (!code || !code.toString().trim()) {
        errors.push({ row: i + 2, message: "Asorti kodu boş olamaz" })
        continue
      }

      const trimmedCode = code.toString().trim()
      if (trimmedCode.length > 20) {
        errors.push({ row: i + 2, message: "Asorti kodu en fazla 20 karakter olabilir" })
        continue
      }

      // 4. Statü alanı boş bırakılmamalıdır
      if (!status || !status.toString().trim()) {
        errors.push({ row: i + 2, message: "Statü alanı boş olamaz" })
        continue
      }

      const trimmedStatus = status.toString().trim()

      // 5. Statü alanına aktif/pasif dışında herhangi bir değer girilmemelidir
      if (trimmedStatus !== "Aktif" && trimmedStatus !== "Pasif") {
        errors.push({ row: i + 2, message: "Statü sadece 'Aktif' veya 'Pasif' olabilir" })
        continue
      }

      // 6. Aynı asorti koduna ait farklı satırlarda farklı statüler tanımlanmamalıdır
      if (codeStatusMap.has(trimmedCode)) {
        const existingStatus = codeStatusMap.get(trimmedCode)
        if (existingStatus !== trimmedStatus) {
          errors.push({ 
            row: i + 2, 
            message: `Asorti kodu '${trimmedCode}' için farklı statü tanımlanmış. Mevcut statü: ${existingStatus}, Yeni statü: ${trimmedStatus}` 
          })
          continue
        }
      } else {
        codeStatusMap.set(trimmedCode, trimmedStatus)
      }

      // 3. Beden US alanı boş bırakılmamalıdır
      if (!sizeUS || !sizeUS.toString().trim()) {
        errors.push({ row: i + 2, message: "Beden US alanı boş olamaz" })
        continue
      }

      const trimmedSizeUS = sizeUS.toString().trim()

      // 3. Beden US alanına entegrasyon dışında bir değer girilmemelidir
      // Hem US tanımlı mı hem de EU karşılığı var mı kontrolü
      if (!validSizeUS.has(trimmedSizeUS)) {
        errors.push({ 
          row: i + 2, 
          message: `Beden US '${trimmedSizeUS}' tanımlı değil veya EU karşılığı bulunamadı. Lütfen önce beden eşleştirme yapın.` 
        })
        continue
      }

      // 2. Miktar alanı boş bırakılmamalıdır, 0'dan büyük tam sayı olmalıdır
      if (!quantityStr || quantityStr.toString().trim() === "") {
        errors.push({ row: i + 2, message: "Miktar alanı boş olamaz" })
        continue
      }

      const quantity = parseInt(quantityStr.toString().trim())
      if (isNaN(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
        errors.push({ row: i + 2, message: "Miktar 0'dan büyük tam sayı olmalıdır" })
        continue
      }

      validRows.push({ 
        code: trimmedCode, 
        status: trimmedStatus, 
        sizeUS: trimmedSizeUS, 
        quantity 
      })
    }

    if (errors.length > 0 && validRows.length === 0) {
      return NextResponse.json({ errors }, { status: 400 })
    }

    // Asortileri grupla ve kaydet
    const grouped = validRows.reduce((acc: any, row: any) => {
      if (!acc[row.code]) {
        acc[row.code] = { code: row.code, status: row.status, items: [] }
      }
      acc[row.code].items.push({ sizeUS: row.sizeUS, quantity: row.quantity })
      return acc
    }, {})

    // Sadece hatasız satırları kaydet
    const results = []
    for (const [code, data] of Object.entries(grouped)) {
      try {
        const existing = await prisma.assortment.findUnique({
          where: { code },
          include: { items: true },
        })

        // Mevcut asorti varsa Excel baz alınarak güncelleme yap
        if (existing) {
          // Mevcut item'ları sil
          await prisma.assortmentItem.deleteMany({
            where: { assortmentId: existing.id },
          })
          
          // Yeni item'ları ekle (Excel baz alınır)
          const updated = await prisma.assortment.update({
            where: { id: existing.id },
            data: {
              status: (data as any).status, // Excel'deki statü
              items: {
                create: (data as any).items.map((item: any) => ({
                  sizeUS: item.sizeUS,
                  quantity: item.quantity,
                })),
              },
            },
            include: { items: true },
          })
          
          results.push(updated)
        } else {
          // Yeni asorti oluştur
          const assortment = await prisma.assortment.create({
            data: {
              code,
              status: (data as any).status,
              items: {
                create: (data as any).items.map((item: any) => ({
                  sizeUS: item.sizeUS,
                  quantity: item.quantity,
                })),
              },
            },
          })

          results.push(assortment)
        }
      } catch (error: any) {
        if (error.code === "P2002") {
          errors.push({ row: 0, message: `Asorti kodu '${code}' zaten tanımlı` })
        } else {
          errors.push({ row: 0, message: `Asorti kodu '${code}' kaydedilirken hata: ${error.message}` })
        }
      }
    }

    return NextResponse.json({
      message: `${results.length} asorti başarıyla eklendi`,
      errors: errors.length > 0 ? errors : undefined,
      results,
    })
  } catch (error) {
    console.error("Toplu asorti girişi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
