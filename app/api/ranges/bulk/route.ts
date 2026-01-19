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

    const buffer = await file.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: "buffer" })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    const data = XLSX.utils.sheet_to_json(worksheet) as any[]

    const errors: { row: number; message: string }[] = []
    const validRows: any[] = []
    
    // Aynı aralık koduna ait farklı statüler kontrolü için
    const rangeStatusMap = new Map<string, string>()

    // Dosya içinde beden US - aralık kodu eşleşmelerini takip et (uyarı için)
    const fileSizeRangeMap = new Map<string, string>() // sizeUS -> rangeName
    
    // Sadece EU karşılığı olan US bedenleri al - genel beden kavramı yok
    const sizeMappings = await prisma.sizeMapping.findMany({
      where: {
        sizeEU: { not: "" }
      },
      select: { sizeUS: true },
    })
    const validSizeUS = new Set(sizeMappings.map((m) => m.sizeUS))

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const name = row["Aralık Adı"] || row["Range Name"] || row["Name"] || row["Aralık Kodu"]
      const description = row["Aralık Açıklaması"] || row["Range Description"] || row["Description"]
      const status = row["Statü"] || row["Status"]
      const sizesStr = row["Beden US"] || row["Size US"] || row["Sizes"] || ""

      // 1. Aralık kodu alanı boş bırakılmamalıdır
      if (!name || !name.toString().trim()) {
        errors.push({ row: i + 2, message: "Aralık kodu boş olamaz" })
        continue
      }

      // 2. Giriş yapılan aralık kodunun başında ve sonunda boşluklar var ise kırpılarak kaydedilmelidir
      const trimmedName = name.toString().trim()
      if (trimmedName.length > 20) {
        errors.push({ row: i + 2, message: "Aralık kodu en fazla 20 karakter olabilir" })
        continue
      }

      // 3. Statü alanı boş bırakılmamalıdır
      if (!status || !status.toString().trim()) {
        errors.push({ row: i + 2, message: "Statü alanı boş olamaz" })
        continue
      }

      const trimmedStatus = status.toString().trim()

      // 4. Statü değeri 0 veya 1 olmalıdır
      if (trimmedStatus !== "0" && trimmedStatus !== "1") {
        errors.push({ row: i + 2, message: "Statü değeri sadece 0 veya 1 olabilir" })
        continue
      }

      // 5. Aynı aralık koduna ait farklı satırlarda farklı statüler tanımlanmamalıdır
      if (rangeStatusMap.has(trimmedName)) {
        const existingStatus = rangeStatusMap.get(trimmedName)
        if (existingStatus !== trimmedStatus) {
          errors.push({ 
            row: i + 2, 
            message: `Aralık kodu '${trimmedName}' için farklı statü tanımlanmış. Mevcut statü: ${existingStatus}, Yeni statü: ${trimmedStatus}` 
          })
          continue
        }
      } else {
        rangeStatusMap.set(trimmedName, trimmedStatus)
      }

      // 6. Beden US alanı boş bırakılmamalıdır
      if (!sizesStr || !sizesStr.toString().trim()) {
        errors.push({ row: i + 2, message: "Beden US alanı boş olamaz" })
        continue
      }

      // Beden validasyonu
      const sizes = sizesStr.toString().split(",").map((s: string) => s.trim()).filter((s: string) => s)
      if (sizes.length === 0) {
        errors.push({ row: i + 2, message: "En az bir beden seçilmelidir" })
        continue
      }

      // Beden US'lerin entegrasyonda olup olmadığını kontrol et
      // Hem US tanımlı mı hem de EU karşılığı var mı kontrolü
      const invalidSizes = sizes.filter((size) => !validSizeUS.has(size))
      if (invalidSizes.length > 0) {
        errors.push({ 
          row: i + 2, 
          message: `Beden US '${invalidSizes.join(", ")}' tanımlı değil veya EU karşılığı bulunamadı. Lütfen önce beden eşleştirme yapın.` 
        })
        continue
      }

      // Dosya içinde aynı beden US takibi (uyarı için, kayıt engellenmez)
      for (const size of sizes) {
        if (!fileSizeRangeMap.has(size)) {
          fileSizeRangeMap.set(size, trimmedName)
        }
      }

      if (description && description.toString().trim().length > 100) {
        errors.push({ row: i + 2, message: "Aralık açıklaması en fazla 100 karakter olabilir" })
        continue
      }

      // Aynı isim kontrolü yapılmıyor - kullanıcı kaydetmek isterse kaydedilebilir
      // Aynı dağılım kontrolü yapılmıyor - kullanıcı kaydetmek isterse kaydedilebilir

      // Statü değerini "Aktif"/"Pasif"e çevir (0 = Pasif, 1 = Aktif)
      const statusValue = trimmedStatus === "1" ? "Aktif" : "Pasif"

      validRows.push({
        name: trimmedName,
        description: description?.toString().trim() || null,
        status: statusValue,
        sizes,
      })
    }

    if (errors.length > 0 && validRows.length === 0) {
      return NextResponse.json({ errors }, { status: 400 })
    }

    // Sadece hatasız satırları kaydet
    const results = []
    for (const row of validRows) {
      try {
        const { sizes, ...rangeData } = row
        
        // Mevcut aralık kontrolü
        const existing = await prisma.range.findUnique({
          where: { name: rangeData.name },
          include: { items: true },
        })
        
        if (existing) {
          // Mevcut item'ları sil
          await prisma.rangeItem.deleteMany({
            where: { rangeId: existing.id },
          })
          
          // Yeni item'ları ekle (Excel baz alınır)
          const updated = await prisma.range.update({
            where: { id: existing.id },
            data: {
              description: rangeData.description,
              status: rangeData.status, // Excel'deki statü
              items: {
                create: sizes.map((size: string) => ({ sizeUS: size })),
              },
            },
            include: { items: true },
          })
          
          results.push(updated)
        } else {
          // Yeni aralık oluştur
          const range = await prisma.range.create({
            data: {
              ...rangeData,
              items: {
                create: sizes.map((size: string) => ({ sizeUS: size })),
              },
            },
          })
          results.push(range)
        }
      } catch (error: any) {
        if (error.code !== "P2002") {
          throw error
        }
      }
    }

    return NextResponse.json({
      message: `${results.length} aralık başarıyla eklendi`,
      errors: errors.length > 0 ? errors : undefined,
      results,
    })
  } catch (error) {
    console.error("Toplu aralık girişi hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
