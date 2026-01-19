import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { readdir, stat } from "fs/promises"
import { join } from "path"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const guidesDir = join(process.cwd(), "public", "uploads", "guides")

    try {
      const files = await readdir(guidesDir)
      const guides = await Promise.all(
        files.map(async (file) => {
          const filePath = join(guidesDir, file)
          const stats = await stat(filePath)
          return {
            id: file,
            name: file.replace(/^\d+-/, ""), // Timestamp'i kaldır
            url: `/uploads/guides/${file}`,
            uploadedAt: stats.birthtime.toISOString(),
          }
        })
      )

      // En yeni önce sırala
      guides.sort((a, b) => 
        new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      )

      return NextResponse.json(guides)
    } catch (error) {
      // Klasör yoksa boş liste döndür
      return NextResponse.json([])
    }
  } catch (error: any) {
    console.error("Kılavuz listesi hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

