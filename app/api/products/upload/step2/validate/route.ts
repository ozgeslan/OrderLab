import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

// PSF Döviz format parse fonksiyonu
function parsePSFDoviz(value: string | undefined): { price: number; currency: string } | null {
  if (!value || !value.toString().trim()) return null
  
  const trimmed = value.toString().trim()
  // Format: "100 Dolar" veya "100 Euro" veya "100 Sterlin"
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s+(Dolar|Euro|Sterlin)$/i)
  
  if (match) {
    const price = parseFloat(match[1])
    const currency = match[2].charAt(0).toUpperCase() + match[2].slice(1).toLowerCase()
    return { price, currency }
  }
  
  return null
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // seasonId şimdilik session'dan alınacak, login ekranına sezon seçimi eklendiğinde oradan gelecek
    // Şimdilik opsiyonel, geçici olarak ilk sezonu kullanacağız
    const { searchParams } = new URL(request.url)
    let seasonId = searchParams.get("seasonId")
    
    if (!seasonId) {
      // Geçici olarak ilk aktif sezonu al
      const firstSeason = await prisma.season.findFirst({
        where: { status: "Aktif" },
        orderBy: { createdAt: "desc" },
      })
      if (!firstSeason) {
        return NextResponse.json({ error: "Aktif sezon bulunamadı" }, { status: 400 })
      }
      seasonId = firstSeason.id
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

    // Master data yükle
    const [
      featureDictionary,
      segments,
      ranges,
      assortments,
      existingProducts,
    ] = await Promise.all([
      prisma.featureDictionary.findMany(),
      prisma.segment.findMany({ where: { status: "Aktif" } }),
      prisma.range.findMany({ where: { status: "Aktif" } }),
      prisma.assortment.findMany({ where: { status: "Aktif" } }),
      prisma.product.findMany({ select: { code: true } }),
    ])

    // Lookup maps
    const featureMap = new Map<string, Set<string>>() // name -> Set<attribute>
    featureDictionary.forEach((fd) => {
      if (!featureMap.has(fd.name)) {
        featureMap.set(fd.name, new Set())
      }
      featureMap.get(fd.name)!.add(fd.attribute)
    })

    const segmentMap = new Map<string, string>()
    segments.forEach((s) => segmentMap.set(s.name, s.id))

    const rangeMap = new Map<string, string>()
    ranges.forEach((r) => rangeMap.set(r.name, r.id))

    const assortmentMap = new Map<string, string>()
    assortments.forEach((a) => assortmentMap.set(a.code, a.id))

    const existingProductCodes = new Set(existingProducts.map((p) => p.code))
    const fileProductCodes = new Set<string>()

    const errors: { row: number; message: string }[] = []
    const previewRows: any[] = []

    for (let i = 0; i < data.length; i++) {
      const row = data[i]
      const productCode = row["Product Code"] || row["productCode"] || row["ProductCode"]
      const pace = row["Pace"] || row["pace"]
      const distance = row["Distance"] || row["distance"]
      const surface = row["Surface"] || row["surface"]
      const runner = row["Runner"] || row["runner"]
      const segmentStr = row["Segment"] || row["segment"]
      const rangeStr = row["Aralık"] || row["aralık"] || row["Range"]
      const assortmentStr = row["Önerilen Asorti"] || row["önerilen asorti"] || row["Recommended Assortment"]
      const psfDoviz = row["PSF Döviz"] || row["psf döviz"] || row["PSF Doviz"]
      const psfTry = row["PSF TRY"] || row["psf try"] || row["PSF Try"]
      const marketingLevel = row["Marketing Level"] || row["marketingLevel"] || row["MarketingLevel"]
      const status = row["Statu"] || row["statu"] || row["Status"] || row["status"]

      const rowErrors: string[] = []

      // Product Code validasyonu
      if (!productCode || !productCode.toString().trim()) {
        rowErrors.push("Product Code boş olamaz")
      } else {
        const trimmedCode = productCode.toString().trim()
        if (fileProductCodes.has(trimmedCode)) {
          rowErrors.push("Product Code dosya içinde tekrar ediyor")
        } else {
          fileProductCodes.add(trimmedCode)
        }
      }

      // Feature Dictionary validasyonları
      if (pace) {
        const paceValue = pace.toString().trim()
        const validPace = featureMap.get("PACE")
        if (!validPace || !validPace.has(paceValue)) {
          rowErrors.push(`Pace değeri geçersiz: ${paceValue}`)
        }
      }

      if (distance) {
        const distanceValue = distance.toString().trim()
        const validDistance = featureMap.get("DISTANCE")
        if (!validDistance || !validDistance.has(distanceValue)) {
          rowErrors.push(`Distance değeri geçersiz: ${distanceValue}`)
        }
      }

      if (surface) {
        const surfaceValue = surface.toString().trim()
        const validSurface = featureMap.get("SURFACE")
        if (!validSurface || !validSurface.has(surfaceValue)) {
          rowErrors.push(`Surface değeri geçersiz: ${surfaceValue}`)
        }
      }

      if (runner) {
        const runnerValue = runner.toString().trim()
        const validRunner = featureMap.get("RUNNER")
        if (!validRunner || !validRunner.has(runnerValue)) {
          rowErrors.push(`Runner değeri geçersiz: ${runnerValue}`)
        }
      }

      // Segment validasyonu (virgülle ayrılmış)
      if (segmentStr) {
        const segmentNames = segmentStr
          .toString()
          .split(",")
          .map((s: string) => s.trim())
          .filter((s: string) => s.length > 0)

        for (const segmentName of segmentNames) {
          if (!segmentMap.has(segmentName)) {
            rowErrors.push(`Segment bulunamadı: ${segmentName}`)
            break
          }
        }
      }

      // Range validasyonu
      if (rangeStr) {
        const rangeName = rangeStr.toString().trim()
        if (!rangeMap.has(rangeName)) {
          rowErrors.push(`Aralık bulunamadı: ${rangeName}`)
        }
      }

      // Assortment validasyonu
      if (assortmentStr) {
        const assortmentCode = assortmentStr.toString().trim()
        if (!assortmentMap.has(assortmentCode)) {
          rowErrors.push(`Asorti bulunamadı: ${assortmentCode}`)
        }
      }

      // PSF Döviz validasyonu
      if (psfDoviz) {
        const parsed = parsePSFDoviz(psfDoviz.toString())
        if (!parsed) {
          rowErrors.push('PSF Döviz formatı geçersiz. Format: "100 Dolar" veya "100 Euro" veya "100 Sterlin"')
        }
      }

      // PSF TRY validasyonu
      if (psfTry) {
        const tryValue = parseFloat(psfTry.toString())
        if (isNaN(tryValue) || tryValue < 0) {
          rowErrors.push("PSF TRY geçerli bir sayı olmalıdır")
        }
      }

      // Marketing Level validasyonu
      if (marketingLevel && marketingLevel.toString().trim() !== "" && marketingLevel.toString().trim().toUpperCase() !== "X") {
        rowErrors.push('Marketing Level sadece "X" veya boş olabilir')
      }

      // Status validasyonu
      if (status !== undefined && status !== null) {
        const statusValue = status.toString().trim()
        if (statusValue !== "0" && statusValue !== "1") {
          rowErrors.push("Statu sadece 0 (Pasif) veya 1 (Aktif) olabilir")
        }
      }

      const isValid = rowErrors.length === 0
      const errorMessage = rowErrors.join("; ")

      if (!isValid) {
        errors.push({ row: i + 2, message: errorMessage })
      }

      previewRows.push({
        row: i + 2,
        productCode: productCode?.toString().trim() || "",
        name: row["Name"]?.toString().trim() || "",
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
    console.error("Step 2 validation error:", error)
    return NextResponse.json(
      { error: error.message || "Validasyon sırasında bir hata oluştu" },
      { status: 500 }
    )
  }
}
