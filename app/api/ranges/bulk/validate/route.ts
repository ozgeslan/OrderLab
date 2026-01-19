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
    const previewRows: any[] = []
    
    // Aynı aralık koduna ait farklı statüler kontrolü için
    const rangeStatusMap = new Map<string, string>()
    
    // Dosya içinde birebir aynı dağılım kontrolü için
    const fileRangeMap = new Map<string, string[]>() // rangeName -> sorted sizes array
    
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
        previewRows.push({
          row: i + 2,
          name: "",
          description: description?.toString().trim() || "",
          status: status?.toString().trim() || "",
          sizes: sizesStr?.toString().trim() || "",
          isValid: false,
          error: "Aralık kodu boş olamaz",
        })
        continue
      }

      // 2. Giriş yapılan aralık kodunun başında ve sonunda boşluklar var ise kırpılarak kaydedilmelidir
      const trimmedName = name.toString().trim()
      if (trimmedName.length > 20) {
        errors.push({ row: i + 2, message: "Aralık kodu en fazla 20 karakter olabilir" })
        previewRows.push({
          row: i + 2,
          name: trimmedName,
          description: description?.toString().trim() || "",
          status: status?.toString().trim() || "",
          sizes: sizesStr?.toString().trim() || "",
          isValid: false,
          error: "Aralık kodu en fazla 20 karakter olabilir",
        })
        continue
      }

      // 3. Statü alanı boş bırakılmamalıdır
      if (!status || !status.toString().trim()) {
        errors.push({ row: i + 2, message: "Statü alanı boş olamaz" })
        previewRows.push({
          row: i + 2,
          name: trimmedName,
          description: description?.toString().trim() || "",
          status: "",
          sizes: sizesStr?.toString().trim() || "",
          isValid: false,
          error: "Statü alanı boş olamaz",
        })
        continue
      }

      const trimmedStatus = status.toString().trim()

      // 4. Statü değeri 0 veya 1 olmalıdır
      if (trimmedStatus !== "0" && trimmedStatus !== "1") {
        errors.push({ row: i + 2, message: "Statü değeri sadece 0 veya 1 olabilir" })
        previewRows.push({
          row: i + 2,
          name: trimmedName,
          description: description?.toString().trim() || "",
          status: trimmedStatus,
          sizes: sizesStr?.toString().trim() || "",
          isValid: false,
          error: "Statü değeri sadece 0 veya 1 olabilir",
        })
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
          previewRows.push({
            row: i + 2,
            name: trimmedName,
            description: description?.toString().trim() || "",
            status: trimmedStatus,
            sizes: sizesStr?.toString().trim() || "",
            isValid: false,
            error: `Aralık kodu '${trimmedName}' için farklı statü tanımlanmış. Mevcut statü: ${existingStatus}, Yeni statü: ${trimmedStatus}`,
          })
          continue
        }
      } else {
        rangeStatusMap.set(trimmedName, trimmedStatus)
      }

      // 6. Beden US alanı boş bırakılmamalıdır
      if (!sizesStr || !sizesStr.toString().trim()) {
        errors.push({ row: i + 2, message: "Beden US alanı boş olamaz" })
        previewRows.push({
          row: i + 2,
          name: trimmedName,
          description: description?.toString().trim() || "",
          status: trimmedStatus,
          sizes: "",
          isValid: false,
          error: "Beden US alanı boş olamaz",
        })
        continue
      }

      // Beden validasyonu
      const sizes = sizesStr.toString().split(",").map((s: string) => s.trim()).filter((s: string) => s)
      if (sizes.length === 0) {
        errors.push({ row: i + 2, message: "En az bir beden seçilmelidir" })
        previewRows.push({
          row: i + 2,
          name: trimmedName,
          description: description?.toString().trim() || "",
          status: trimmedStatus,
          sizes: "",
          isValid: false,
          error: "En az bir beden seçilmelidir",
        })
        continue
      }

      // Beden US'lerin entegrasyonda olup olmadığını kontrol et
      // Hem US tanımlı mı hem de EU karşılığı var mı kontrolü
      const invalidSizes = sizes.filter((size) => !validSizeUS.has(size))
      if (invalidSizes.length > 0) {
        const errorMessage = `Beden US '${invalidSizes.join(", ")}' tanımlı değil veya EU karşılığı bulunamadı. Lütfen önce beden eşleştirme yapın.`
        errors.push({ row: i + 2, message: errorMessage })
        previewRows.push({
          row: i + 2,
          name: trimmedName,
          description: description?.toString().trim() || "",
          status: trimmedStatus,
          sizes: sizesStr?.toString().trim() || "",
          isValid: false,
          error: errorMessage,
        })
        continue
      }

      // Dosya içinde birebir aynı dağılım kontrolü
      const newSizesSorted = [...sizes].sort()
      let fileDuplicateWarning = ""
      for (const [existingRangeName, existingSizes] of fileRangeMap.entries()) {
        if (
          existingRangeName !== trimmedName &&
          existingSizes.length === newSizesSorted.length &&
          existingSizes.every((size, index) => size === newSizesSorted[index])
        ) {
          fileDuplicateWarning = `Bu aralık aynı dağılıma sahip (${existingRangeName}). Yine de kaydetmek ister misiniz?`
          break
        }
      }
      // Mevcut aralığı dosya haritasına ekle
      fileRangeMap.set(trimmedName, newSizesSorted)

      if (description && description.toString().trim().length > 100) {
        errors.push({ row: i + 2, message: "Aralık açıklaması en fazla 100 karakter olabilir" })
        previewRows.push({
          row: i + 2,
          name: trimmedName,
          description: description?.toString().trim() || "",
          status: trimmedStatus,
          sizes: sizes.join(","),
          isValid: false,
          error: "Aralık açıklaması en fazla 100 karakter olabilir",
        })
        continue
      }

      // Aynı isim kontrolü (veritabanında) - uyarı olarak göster
      const existing = await prisma.range.findUnique({
        where: { name: trimmedName },
        include: { items: true },
      })

      let warningMessage = ""
      if (existing) {
        // Birebir aynı dağılım kontrolü
        const existingSizes = existing.items.map((item) => item.sizeUS).sort()
        
        const hasSameDistribution = 
          existingSizes.length === newSizesSorted.length &&
          existingSizes.every((size, index) => size === newSizesSorted[index])
        
        if (hasSameDistribution) {
          // Aynı kod + aynı dağılım
          warningMessage = `İçerde aynı dağılıma ait '${trimmedName}' kodu bulunmaktadır.`
        } else {
          // Aynı kod + farklı dağılım
          warningMessage = `Aynı kodlu tanım bulunmakta, güncellenecektir.`
        }
      }

      // Önce dosya içinde birebir aynı dağılım kontrolü
      if (fileDuplicateWarning && !warningMessage) {
        warningMessage = fileDuplicateWarning
      }
      
      // Sonra veritabanında birebir aynı dağılım kontrolü (farklı isimle)
      if (!existing) {
        const allRanges = await prisma.range.findMany({
          include: {
            items: {
              select: { sizeUS: true },
            },
          },
        })
        
        for (const range of allRanges) {
          const existingSizes = range.items.map((item) => item.sizeUS).sort()
          
          // Birebir aynı dağılım kontrolü
          if (
            existingSizes.length === newSizesSorted.length &&
            existingSizes.every((size, index) => size === newSizesSorted[index])
          ) {
            warningMessage = `Bu aralık aynı dağılıma sahip (${range.name}). Yine de kaydetmek ister misiniz?`
            break
          }
        }
      }


      // Geçerli satır (uyarı olsa bile geçerli sayılır)
      previewRows.push({
        row: i + 2,
        name: trimmedName,
        description: description?.toString().trim() || "",
        status: trimmedStatus,
        sizes: sizes.join(","),
        isValid: true,
        error: warningMessage || null,
      })
    }

    return NextResponse.json({ 
      errors, 
      valid: errors.length === 0,
      preview: previewRows,
    })
  } catch (error) {
    console.error("Validasyon hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
