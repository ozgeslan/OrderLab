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
    const productCode = code?.trim()

    if (!productCode || productCode.length === 0) {
      console.error("Product image API: Product code is missing or empty", { code, productCode })
      return NextResponse.json({ error: "Product code gerekli" }, { status: 400 })
    }

    // Query parameter'dan index'i al (çok açılı görsel için)
    const { searchParams } = new URL(request.url)
    const indexParam = searchParams.get("index")
    const imageIndex = indexParam ? parseInt(indexParam, 10) : null

    // Product code ile eşleşen görseli bul
    // Format: ST001.jpg, ST001_1.jpg, ST001_2.jpg, ... ST001_6.jpg
    const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"]
    const imagesDir = path.join(process.cwd(), "public", "images", "products")

    // Images dizini yoksa oluştur
    if (!fs.existsSync(imagesDir)) {
      fs.mkdirSync(imagesDir, { recursive: true })
    }

    let imagePath: string | null = null

    // Eğer index belirtilmişse, o index'teki görseli bul
    if (imageIndex !== null && imageIndex >= 1 && imageIndex <= 6) {
      // ST001_1.jpg, ST001_2.jpg formatında ara
      for (const ext of imageExtensions) {
        const candidatePath = path.join(imagesDir, `${productCode}_${imageIndex}${ext}`)
        if (fs.existsSync(candidatePath)) {
          imagePath = candidatePath
          break
        }
      }

      // Case-insensitive arama
      if (!imagePath) {
        try {
          const files = fs.readdirSync(imagesDir)
          const productCodeLower = productCode.toLowerCase()
          const searchPattern = `${productCodeLower}_${imageIndex}`

          for (const file of files) {
            const fileLower = file.toLowerCase()
            const fileNameWithoutExt = path.parse(fileLower).name

            if (fileNameWithoutExt === searchPattern) {
              const fullPath = path.join(imagesDir, file)
              const ext = path.extname(fileLower).toLowerCase()
              if (imageExtensions.includes(ext)) {
                imagePath = fullPath
                break
              }
            }
          }
        } catch (error) {
          console.error("Dosya listesi okunurken hata:", error)
        }
      }
    } else {
      // Index yoksa, ilk görseli bul (backward compatible)
      // Önce ST001.jpg veya ST001_1.jpg formatında ara
      
      // 1. ST001.jpg formatında ara (exact match)
      for (const ext of imageExtensions) {
        const candidatePath = path.join(imagesDir, `${productCode}${ext}`)
        if (fs.existsSync(candidatePath)) {
          imagePath = candidatePath
          break
        }
      }

      // 2. ST001_1.jpg formatında ara
      if (!imagePath) {
        for (const ext of imageExtensions) {
          const candidatePath = path.join(imagesDir, `${productCode}_1${ext}`)
          if (fs.existsSync(candidatePath)) {
            imagePath = candidatePath
            break
          }
        }
      }

      // 3. Case-insensitive arama
      if (!imagePath) {
        try {
          const files = fs.readdirSync(imagesDir)
          const productCodeLower = productCode.toLowerCase()

          for (const file of files) {
            const fileLower = file.toLowerCase()
            const fileNameWithoutExt = path.parse(fileLower).name

            // ST001 veya ST001_1 formatında eşleşme
            if (
              fileNameWithoutExt === productCodeLower ||
              fileNameWithoutExt === `${productCodeLower}_1`
            ) {
              const fullPath = path.join(imagesDir, file)
              const ext = path.extname(fileLower).toLowerCase()
              if (imageExtensions.includes(ext)) {
                imagePath = fullPath
                break
              }
            }
          }
        } catch (error) {
          console.error("Dosya listesi okunurken hata:", error)
        }
      }
    }

    if (!imagePath) {
      // Default görsel döndür veya 404
      return NextResponse.json({ error: "Görsel bulunamadı" }, { status: 404 })
    }

    // Dosya istatistiklerini al (değişiklik tarihi için)
    const stats = fs.statSync(imagePath)
    const lastModified = stats.mtime
    const etag = `"${stats.mtime.getTime()}-${stats.size}"`

    // If-None-Match header'ını kontrol et (cache validation)
    const ifNoneMatch = request.headers.get("if-none-match")
    if (ifNoneMatch === etag) {
      return new NextResponse(null, {
        status: 304, // Not Modified
        headers: {
          "ETag": etag,
          "Cache-Control": "public, max-age=3600, must-revalidate", // 1 saat cache, ama dosya değişirse yeniden kontrol et
        },
      })
    }

    // Görseli oku ve döndür
    const imageBuffer = fs.readFileSync(imagePath)
    const ext = path.extname(imagePath).toLowerCase()
    const contentType =
      ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".png"
          ? "image/png"
          : ext === ".gif"
            ? "image/gif"
            : "image/webp"

    return new NextResponse(imageBuffer, {
      headers: {
        "Content-Type": contentType,
        "ETag": etag,
        "Last-Modified": lastModified.toUTCString(),
        "Cache-Control": "public, max-age=3600, must-revalidate", // 1 saat cache, ama dosya değişirse yeniden kontrol et
      },
    })
  } catch (error: any) {
    console.error("Product image error:", error)
    // Eğer params await hatası ise, daha açıklayıcı mesaj ver
    if (error.message?.includes("params") || error.message?.includes("code") || error.message?.includes("Cannot read")) {
      console.error("Params parsing error:", error)
      return NextResponse.json(
        { error: "Ürün kodu alınamadı" },
        { status: 400 }
      )
    }
    return NextResponse.json(
      { error: error.message || "Görsel yüklenirken bir hata oluştu" },
      { status: 500 }
    )
  }
}
