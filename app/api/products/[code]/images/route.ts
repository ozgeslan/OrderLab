import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import fs from "fs"
import path from "path"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "admin" && session.user.role !== "customer")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { code } = await params
    const productCode = code

    if (!productCode) {
      return NextResponse.json({ error: "Product code gerekli" }, { status: 400 })
    }

    // Tüm görselleri bul (ST001.jpg, ST001_1.jpg, ST001_2.jpg, ... ST001_6.jpg)
    const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"]
    const imagesDir = path.join(process.cwd(), "public", "images", "products")

    // Images dizini yoksa oluştur
    if (!fs.existsSync(imagesDir)) {
      fs.mkdirSync(imagesDir, { recursive: true })
    }

    const productCodeLower = productCode.toLowerCase()
    const foundImages: { index: number; url: string }[] = []
    const foundIndexes = new Set<number>()

    try {
      const files = fs.readdirSync(imagesDir)

      // ST001_1.jpg, ST001_2.jpg, ... ST001_6.jpg formatlarını bul
      for (let i = 1; i <= 6; i++) {
        let found = false

        // Exact match: ST001_1.jpg formatında ara
        for (const ext of imageExtensions) {
          const candidatePath = path.join(imagesDir, `${productCode}_${i}${ext}`)
          if (fs.existsSync(candidatePath)) {
            foundImages.push({
              index: i,
              url: `/api/products/${productCode}/image?index=${i}`,
            })
            foundIndexes.add(i)
            found = true
            break
          }
        }

        // Case-insensitive match
        if (!found) {
          const searchPattern = `${productCodeLower}_${i}`
          for (const file of files) {
            const fileLower = file.toLowerCase()
            const fileNameWithoutExt = path.parse(fileLower).name

            if (fileNameWithoutExt === searchPattern) {
              const ext = path.extname(fileLower).toLowerCase()
              if (imageExtensions.includes(ext)) {
                foundImages.push({
                  index: i,
                  url: `/api/products/${productCode}/image?index=${i}`,
                })
                foundIndexes.add(i)
                found = true
                break
              }
            }
          }
        }
      }

      // Eğer ST001_1.jpg bulunamadıysa, ST001.jpg formatını kontrol et (index 1 olarak kabul et)
      if (!foundIndexes.has(1)) {
        for (const ext of imageExtensions) {
          const candidatePath = path.join(imagesDir, `${productCode}${ext}`)
          if (fs.existsSync(candidatePath)) {
            foundImages.push({
              index: 1,
              url: `/api/products/${productCode}/image`,
            })
            foundIndexes.add(1)
            break
          }
        }

        // Case-insensitive kontrol
        if (!foundIndexes.has(1)) {
          for (const file of files) {
            const fileLower = file.toLowerCase()
            const fileNameWithoutExt = path.parse(fileLower).name

            if (fileNameWithoutExt === productCodeLower) {
              const ext = path.extname(fileLower).toLowerCase()
              if (imageExtensions.includes(ext)) {
                foundImages.push({
                  index: 1,
                  url: `/api/products/${productCode}/image`,
                })
                foundIndexes.add(1)
                break
              }
            }
          }
        }
      }

      // Index'e göre sırala
      foundImages.sort((a, b) => a.index - b.index)
    } catch (error) {
      console.error("Dosya listesi okunurken hata:", error)
    }

    return NextResponse.json({
      productCode,
      images: foundImages,
      count: foundImages.length,
    })
  } catch (error: any) {
    console.error("Product images error:", error)
    return NextResponse.json(
      { error: error.message || "Görseller yüklenirken bir hata oluştu" },
      { status: 500 }
    )
  }
}
