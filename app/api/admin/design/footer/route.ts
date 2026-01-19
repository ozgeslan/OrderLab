import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let footerSettings = await prisma.footerSettings.findFirst()

    if (!footerSettings) {
      // İlk kez oluşturuluyorsa boş bir kayıt oluştur
      footerSettings = await prisma.footerSettings.create({
        data: {},
      })
    }

    return NextResponse.json(footerSettings)
  } catch (error: any) {
    console.error("Footer ayarları yükleme hatası:", error)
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

    const body = await request.json()
    const {
      contactAddress,
      contactEmail,
      contactPhone,
      facebookUrl,
      instagramUrl,
      linkedinUrl,
      aboutUsLink,
      disclosureLink,
    } = body

    let footerSettings = await prisma.footerSettings.findFirst()

    if (footerSettings) {
      // Güncelle
      footerSettings = await prisma.footerSettings.update({
        where: { id: footerSettings.id },
        data: {
          contactAddress: contactAddress || null,
          contactEmail: contactEmail || null,
          contactPhone: contactPhone || null,
          facebookUrl: facebookUrl || null,
          instagramUrl: instagramUrl || null,
          linkedinUrl: linkedinUrl || null,
          aboutUsLink: aboutUsLink || null,
          disclosureLink: disclosureLink || null,
        },
      })
    } else {
      // Yeni oluştur
      footerSettings = await prisma.footerSettings.create({
        data: {
          contactAddress: contactAddress || null,
          contactEmail: contactEmail || null,
          contactPhone: contactPhone || null,
          facebookUrl: facebookUrl || null,
          instagramUrl: instagramUrl || null,
          linkedinUrl: linkedinUrl || null,
          aboutUsLink: aboutUsLink || null,
          disclosureLink: disclosureLink || null,
        },
      })
    }

    return NextResponse.json(footerSettings)
  } catch (error: any) {
    console.error("Footer ayarları kaydetme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

