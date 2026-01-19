import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

const roles = [
  {
    name: "Admin",
    description: "Tüm yetkilere sahip yönetici rolü",
    permissions: {
      "product_list_upload": true,
      "range_definition": true,
      "product_range_distribution": true,
      "assortment_definition": true,
      "product_assortment_distribution": true,
      "user_management": true,
      "segment_definition": true,
      "product_segment_distribution": true,
      "order_editing": true,
      "quantity_order_editing": true,
      "sized_order_editing": true,
      "role_management": true,
      "customer_segment_definition": true,
      "order_approval": true,
      "banner_editing": true,
      "homepage_product_groups": true,
      "product_group_selection": true,
      "footer": true,
      "log_reporting": true,
      "cubing": true,
      "order_reporting": true,
      "dealer_panel": false,
      "season_management": true
    }
  },
  {
    name: "Satış Yöneticisi",
    description: "Satış yönetimi ve sipariş işlemleri",
    permissions: {
      "user_management": true,
      "order_editing": true,
      "quantity_order_editing": true,
      "sized_order_editing": true,
      "customer_segment_definition": true,
      "order_approval": true,
      "order_reporting": true,
      "dealer_panel": true
    }
  },
  {
    name: "Satış Müdürü",
    description: "Satış yönetimi ve sipariş işlemleri",
    permissions: {
      "user_management": true,
      "order_editing": true,
      "quantity_order_editing": true,
      "sized_order_editing": true,
      "customer_segment_definition": true,
      "order_approval": true,
      "order_reporting": true,
      "dealer_panel": true
    }
  },
  {
    name: "Tasarım",
    description: "Tasarım ve görsel yönetimi",
    permissions: {
      "banner_editing": true,
      "footer": true
    }
  },
  {
    name: "Bayi",
    description: "Bayi paneli erişimi",
    permissions: {
      "dealer_panel": true
    }
  },
  {
    name: "Ürün Ekibi",
    description: "Ürün yönetimi ve sipariş işlemleri",
    permissions: {
      "product_list_upload": true,
      "range_definition": true,
      "product_range_distribution": true,
      "assortment_definition": true,
      "product_assortment_distribution": true,
      "user_management": true,
      "segment_definition": true,
      "product_segment_distribution": true,
      "order_editing": true,
      "quantity_order_editing": true,
      "sized_order_editing": true,
      "customer_segment_definition": true,
      "order_approval": true,
      "banner_editing": true,
      "homepage_product_groups": true,
      "product_group_selection": true,
      "footer": true,
      "order_reporting": true,
      "season_management": true
    }
  }
]

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const results = []

    for (const roleData of roles) {
      // Rol zaten var mı kontrol et
      const existing = await prisma.role.findUnique({
        where: { name: roleData.name }
      })

      if (existing) {
        const updated = await prisma.role.update({
          where: { id: existing.id },
          data: {
            description: roleData.description,
            permissions: JSON.stringify(roleData.permissions)
          }
        })
        results.push({ action: "updated", role: updated.name })
      } else {
        const created = await prisma.role.create({
          data: {
            name: roleData.name,
            description: roleData.description,
            permissions: JSON.stringify(roleData.permissions)
          }
        })
        results.push({ action: "created", role: created.name })
      }
    }

    return NextResponse.json({
      success: true,
      message: "Roller başarıyla eklendi/güncellendi",
      results
    })
  } catch (error: any) {
    console.error("Rol ekleme hatası:", error)
    return NextResponse.json(
      { error: "Internal server error", details: error.message },
      { status: 500 }
    )
  }
}
