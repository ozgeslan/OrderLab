import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// DELETE /api/customer/favorites/[productId] - Favoriden çıkar
export async function DELETE(
  request: NextRequest,
  { params }: { params: { productId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    // Admin ve customer erişebilir
    if (!session || (session.user.role !== "customer" && session.user.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Favoriyi bul ve sil
    await prisma.favorite.deleteMany({
      where: {
        userId: session.user.id,
        productId: params.productId,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Favori silme hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
