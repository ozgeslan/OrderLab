import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { createLog } from "@/lib/log"

// POST: Log kaydı oluştur
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { action, description, entity, entityId } = body

    await createLog({
      userId: session.user.id,
      userName: session.user.name || null,
      userEmail: session.user.email || null,
      action: action || "unknown",
      description: description || null,
      entity: entity || null,
      entityId: entityId || null,
      request,
      method: "POST",
      path: "/api/auth/log",
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Log kaydı hatası:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// GET: Basit bir health check
export async function GET(request: NextRequest) {
  return NextResponse.json({ status: "ok" })
}
