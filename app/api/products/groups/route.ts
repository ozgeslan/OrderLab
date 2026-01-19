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

    // TODO: Ürün liste yükleme ekranı yapıldıktan sonra Product tablosundan unique productGroup değerleri çekilecek
    // Şimdilik boş array döndürüyoruz
    const groups: string[] = []

    // Gelecekte şöyle olacak:
    // const products = await prisma.product.findMany({
    //   select: { productGroup: true },
    //   distinct: ['productGroup'],
    // })
    // const groups = products.map(p => p.productGroup).filter(Boolean)

    return NextResponse.json(groups)
  } catch (error) {
    console.error("Ürün grupları hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
