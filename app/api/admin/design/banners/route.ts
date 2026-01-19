import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const banners = await prisma.banner.findMany({
      orderBy: { order: "asc" },
    })

    return NextResponse.json(banners)
  } catch (error: any) {
    console.error("Banner listesi hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const name = formData.get("name") as string
    const description = formData.get("description") as string | null
    const linkUrl = formData.get("linkUrl") as string | null
    const orderParam = formData.get("order") as string | null
    const file = formData.get("file") as File

    if (!name || !file) {
      return NextResponse.json(
        { error: "Banner adı ve görsel zorunludur" },
        { status: 400 }
      )
    }

    // Order'ı otomatik belirle (mevcut banner sayısı + 1)
    const existingBanners = await prisma.banner.findMany({
      orderBy: { order: "desc" },
      take: 1,
    })
    const order = orderParam ? parseInt(orderParam) : (existingBanners.length > 0 ? existingBanners[0].order + 1 : 0)

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Sadece görsel dosyaları yüklenebilir" },
        { status: 400 }
      )
    }

    // Uploads klasörünü oluştur
    const uploadsDir = join(process.cwd(), "public", "uploads", "banners")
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

    const imageUrl = `/uploads/banners/${fileName}`

    // Banner'ı kaydet
    const banner = await prisma.banner.create({
      data: {
        name,
        description: description || null,
        imageUrl,
        linkUrl: linkUrl || null,
        order: order,
        isActive: true,
      },
    })

    return NextResponse.json(banner, { status: 201 })
  } catch (error: any) {
    console.error("Banner oluşturma hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

