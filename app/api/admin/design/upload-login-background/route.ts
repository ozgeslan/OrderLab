import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Prisma client'ın LoginBackground modelini kontrol et
    if (!prisma.loginBackground) {
      console.error("LoginBackground modeli Prisma client'ta bulunamadı!")
      return NextResponse.json(
        { error: "Database model not found. Please run 'npx prisma generate'" },
        { status: 500 }
      )
    }

    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return NextResponse.json({ error: "Dosya bulunamadı" }, { status: 400 })
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Sadece görsel dosyaları yüklenebilir" },
        { status: 400 }
      )
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Dosya boyutu 5MB'dan küçük olmalıdır" },
        { status: 400 }
      )
    }

    // Uploads klasörünü oluştur
    const uploadsDir = join(process.cwd(), "public", "uploads", "login-backgrounds")
    if (!existsSync(uploadsDir)) {
      await mkdir(uploadsDir, { recursive: true })
    }

    // Dosya adını oluştur
    const timestamp = Date.now()
    const fileName = `${timestamp}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`
    const filePath = join(uploadsDir, fileName)

    // Dosyayı kaydet
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    const imageUrl = `/uploads/login-backgrounds/${fileName}`

    // Eski aktif arka planı pasif yap
    await prisma.loginBackground.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    })

    // Yeni arka planı kaydet
    await prisma.loginBackground.create({
      data: {
        imageUrl,
        isActive: true,
      },
    })

    return NextResponse.json({
      message: "Giriş ekranı arka planı başarıyla güncellendi",
      imageUrl,
    })
  } catch (error: any) {
    console.error("Arka plan yükleme hatası:", error)
    console.error("Hata detayı:", error.message)
    console.error("Stack trace:", error.stack)
    return NextResponse.json(
      { 
        error: "Internal server error",
        details: process.env.NODE_ENV === "development" ? error.message : undefined
      },
      { status: 500 }
    )
  }
}

