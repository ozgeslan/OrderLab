import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { writeFile, unlink, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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
    const file = formData.get("file") as File | null

    if (!name) {
      return NextResponse.json(
        { error: "Banner adı zorunludur" },
        { status: 400 }
      )
    }

    const existingBanner = await prisma.banner.findUnique({
      where: { id: params.id },
    })

    if (!existingBanner) {
      return NextResponse.json({ error: "Banner bulunamadı" }, { status: 404 })
    }

    let imageUrl = existingBanner.imageUrl

    // Yeni dosya yüklendiyse
    if (file) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          { error: "Sadece görsel dosyaları yüklenebilir" },
          { status: 400 }
        )
      }

      const uploadsDir = join(process.cwd(), "public", "uploads", "banners")
      if (!existsSync(uploadsDir)) {
        await mkdir(uploadsDir, { recursive: true })
      }

      const timestamp = Date.now()
      const fileName = `${timestamp}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`
      const filePath = join(uploadsDir, fileName)

      const bytes = await file.arrayBuffer()
      const buffer = Buffer.from(bytes)
      await writeFile(filePath, buffer)

      imageUrl = `/uploads/banners/${fileName}`

      // Eski dosyayı sil
      const oldFilePath = join(process.cwd(), "public", existingBanner.imageUrl)
      if (existsSync(oldFilePath)) {
        try {
          await unlink(oldFilePath)
        } catch (error) {
          console.error("Eski dosya silinirken hata:", error)
        }
      }
    }

    // Order'ı mevcut değerden al veya parametreden
    const order = orderParam ? parseInt(orderParam) : existingBanner.order

    const banner = await prisma.banner.update({
      where: { id: params.id },
      data: {
        name,
        description: description || null,
        imageUrl,
        linkUrl: linkUrl || null,
        order: order,
      },
    })

    return NextResponse.json(banner)
  } catch (error: any) {
    console.error("Banner güncelleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const banner = await prisma.banner.findUnique({
      where: { id: params.id },
    })

    if (!banner) {
      return NextResponse.json({ error: "Banner bulunamadı" }, { status: 404 })
    }

    // Banner'ı sil (ilişkili ürünler cascade ile silinecek)
    await prisma.banner.delete({
      where: { id: params.id },
    })

    // Dosyayı sil
    const filePath = join(process.cwd(), "public", banner.imageUrl)
    if (existsSync(filePath)) {
      try {
        await unlink(filePath)
      } catch (error) {
        console.error("Dosya silinirken hata:", error)
      }
    }

    return NextResponse.json({ message: "Banner başarıyla silindi" })
  } catch (error: any) {
    console.error("Banner silme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

