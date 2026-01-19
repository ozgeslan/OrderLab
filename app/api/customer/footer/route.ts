import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET /api/customer/footer - Footer ayarlarını getir
export async function GET(request: NextRequest) {
  try {
    // Footer ayarlarını getir (varsa ilk kaydı, yoksa boş obje)
    const footerSettings = await prisma.footerSettings.findFirst()

    if (!footerSettings) {
      return NextResponse.json({
        contactAddress: null,
        contactEmail: null,
        contactPhone: null,
        facebookUrl: null,
        instagramUrl: null,
        linkedinUrl: null,
        aboutUsLink: null,
        disclosureLink: null,
      })
    }

    return NextResponse.json(footerSettings)
  } catch (error: any) {
    console.error("Footer ayarları getirme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
