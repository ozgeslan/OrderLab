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
    const previewRows: any[] = []
    const codeStatusMap = new Map<string, string>()

    // Tüm size mapping'leri önceden yükle (entegrasyon kontrolü için)
    const sizeMappings = await prisma.sizeMapping.findMany({
      select: { sizeUS: true },
    })
    const validSizeUS = new Set(sizeMappings.map((m) => m.sizeUS))

    // Asortileri grupla (aynı dağılım kontrolü için)
    const groupedRows = new Map<string, any[]>()

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const code = row["Asorti Kodu"] || row["Code"] || row["code"]
      const status = row["Statü"] || row["Status"] || row["status"]
      const sizeUS = row["Beden US"] || row["Size US"] || row["sizeUS"] || row["SizeUS"]
      const quantityStr = row["Miktar"] || row["Quantity"] || row["quantity"]

      // 1. Asorti kodu alanı boş bırakılmamalıdır ve başında/sonunda boşluklar kırpılmalıdır
      if (!code || !code.toString().trim()) {
        errors.push({ row: i + 2, message: "Asorti kodu boş olamaz" })
        previewRows.push({
          row: i + 2,
          code: "",
          status: status?.toString().trim() || "",
          sizeUS: sizeUS?.toString().trim() || "",
          quantity: quantityStr?.toString().trim() || "",
          isValid: false,
          error: "Asorti kodu boş olamaz",
        })
        continue
      }

      const trimmedCode = code.toString().trim()
      if (trimmedCode.length > 20) {
        errors.push({ row: i + 2, message: "Asorti kodu en fazla 20 karakter olabilir" })
        previewRows.push({
          row: i + 2,
          code: trimmedCode,
          status: status?.toString().trim() || "",
          sizeUS: sizeUS?.toString().trim() || "",
          quantity: quantityStr?.toString().trim() || "",
          isValid: false,
          error: "Asorti kodu en fazla 20 karakter olabilir",
        })
        continue
      }

      // 4. Statü alanı boş bırakılmamalıdır
      if (!status || !status.toString().trim()) {
        errors.push({ row: i + 2, message: "Statü alanı boş olamaz" })
        previewRows.push({
          row: i + 2,
          code: trimmedCode,
          status: "",
          sizeUS: sizeUS?.toString().trim() || "",
          quantity: quantityStr?.toString().trim() || "",
          isValid: false,
          error: "Statü alanı boş olamaz",
        })
        continue
      }

      const trimmedStatus = status.toString().trim()

      // 5. Statü alanına aktif/pasif dışında herhangi bir değer girilmemelidir
      if (trimmedStatus !== "Aktif" && trimmedStatus !== "Pasif") {
        errors.push({ row: i + 2, message: "Statü sadece 'Aktif' veya 'Pasif' olabilir" })
        previewRows.push({
          row: i + 2,
          code: trimmedCode,
          status: trimmedStatus,
          sizeUS: sizeUS?.toString().trim() || "",
          quantity: quantityStr?.toString().trim() || "",
          isValid: false,
          error: "Statü sadece 'Aktif' veya 'Pasif' olabilir",
        })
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
          previewRows.push({
            row: i + 2,
            code: trimmedCode,
            status: trimmedStatus,
            sizeUS: sizeUS?.toString().trim() || "",
            quantity: quantityStr?.toString().trim() || "",
            isValid: false,
            error: `Asorti kodu '${trimmedCode}' için farklı statü tanımlanmış. Mevcut statü: ${existingStatus}, Yeni statü: ${trimmedStatus}`,
          })
          continue
        }
      } else {
        codeStatusMap.set(trimmedCode, trimmedStatus)
      }

      // 3. Beden US alanı boş bırakılmamalıdır
      if (!sizeUS || !sizeUS.toString().trim()) {
        errors.push({ row: i + 2, message: "Beden US alanı boş olamaz" })
        previewRows.push({
          row: i + 2,
          code: trimmedCode,
          status: trimmedStatus,
          sizeUS: "",
          quantity: quantityStr?.toString().trim() || "",
          isValid: false,
          error: "Beden US alanı boş olamaz",
        })
        continue
      }

      const trimmedSizeUS = sizeUS.toString().trim()

      // 3. Beden US alanına entegrasyon dışında bir değer girilmemelidir
      // Hem US tanımlı mı hem de EU karşılığı var mı kontrolü
      if (!validSizeUS.has(trimmedSizeUS)) {
        const errorMessage = `Beden US '${trimmedSizeUS}' tanımlı değil veya EU karşılığı bulunamadı. Lütfen önce beden eşleştirme yapın.`
        errors.push({ 
          row: i + 2, 
          message: errorMessage
        })
        previewRows.push({
          row: i + 2,
          code: trimmedCode,
          status: trimmedStatus,
          sizeUS: trimmedSizeUS,
          quantity: quantityStr?.toString().trim() || "",
          isValid: false,
          error: errorMessage,
        })
        continue
      }

      // 2. Miktar alanı boş bırakılmamalıdır, 0'dan büyük tam sayı olmalıdır
      if (!quantityStr || quantityStr.toString().trim() === "") {
        errors.push({ row: i + 2, message: "Miktar alanı boş olamaz" })
        previewRows.push({
          row: i + 2,
          code: trimmedCode,
          status: trimmedStatus,
          sizeUS: trimmedSizeUS,
          quantity: "",
          isValid: false,
          error: "Miktar alanı boş olamaz",
        })
        continue
      }

      const quantity = parseInt(quantityStr.toString().trim())
      if (isNaN(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
        errors.push({ row: i + 2, message: "Miktar 0'dan büyük tam sayı olmalıdır" })
        previewRows.push({
          row: i + 2,
          code: trimmedCode,
          status: trimmedStatus,
          sizeUS: trimmedSizeUS,
          quantity: quantityStr.toString().trim(),
          isValid: false,
          error: "Miktar 0'dan büyük tam sayı olmalıdır",
        })
        continue
      }

      // Geçerli satır
      previewRows.push({
        row: i + 2,
        code: trimmedCode,
        status: trimmedStatus,
        sizeUS: trimmedSizeUS,
        quantity: quantity,
        isValid: true,
        error: null,
      })

      // Gruplama için ekle
      if (!groupedRows.has(trimmedCode)) {
        groupedRows.set(trimmedCode, [])
      }
      groupedRows.get(trimmedCode)!.push({ sizeUS: trimmedSizeUS, quantity })
    }

    // 7. Mevcut asorti kontrolü - uyarı mesajları
    // Önce tüm asortileri yükle (birebir aynı dağılım kontrolü için)
    const allAssortments = await prisma.assortment.findMany({
      include: { items: true },
    })

    for (const [code, items] of groupedRows.entries()) {
      const newItemsSorted = items
        .map((i: any) => ({ sizeUS: i.sizeUS, quantity: i.quantity }))
        .sort((a: any, b: any) => a.sizeUS.localeCompare(b.sizeUS))

      // Uyarı mesajlarını biriktir
      const warningMessages: string[] = []

      // Önce birebir aynı dağılım kontrolü (tüm asortilerde)
      for (const assortment of allAssortments) {
        const existingItemsSorted = assortment.items
          .map((i: any) => ({ sizeUS: i.sizeUS, quantity: i.quantity }))
          .sort((a: any, b: any) => a.sizeUS.localeCompare(b.sizeUS))
        
        const hasSameDistribution = 
          newItemsSorted.length === existingItemsSorted.length &&
          newItemsSorted.every((newItem: any, index: number) => 
            newItem.sizeUS === existingItemsSorted[index].sizeUS &&
            newItem.quantity === existingItemsSorted[index].quantity
          )

        if (hasSameDistribution) {
          warningMessages.push(`İçerde aynı dağılıma ait '${assortment.code}' kodu bulunmaktadır.`)
        }
      }

      // Aynı kod kontrolü
      const existing = allAssortments.find((a) => a.code === code)
      if (existing) {
        // Aynı kod + farklı dağılım
        warningMessages.push(`Aynı kodlu tanım bulunmakta, güncellenecektir.`)
      }

      // Tüm uyarı mesajlarını birleştir
      if (warningMessages.length > 0) {
        const warningMessage = warningMessages.join(" ")
        previewRows.forEach((row) => {
          if (row.code === code) {
            row.error = warningMessage // Uyarı olarak göster, geçerli sayılır
          }
        })
      }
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
