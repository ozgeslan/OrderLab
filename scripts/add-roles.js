const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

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

async function addRoles() {
  try {
    console.log("Roller ekleniyor...")
    
    for (const roleData of roles) {
      // Rol zaten var mı kontrol et
      const existing = await prisma.role.findUnique({
        where: { name: roleData.name }
      })

      if (existing) {
        console.log(`Rol "${roleData.name}" zaten mevcut, güncelleniyor...`)
        await prisma.role.update({
          where: { id: existing.id },
          data: {
            description: roleData.description,
            permissions: JSON.stringify(roleData.permissions)
          }
        })
        console.log(`✓ Rol "${roleData.name}" güncellendi`)
      } else {
        await prisma.role.create({
          data: {
            name: roleData.name,
            description: roleData.description,
            permissions: JSON.stringify(roleData.permissions)
          }
        })
        console.log(`✓ Rol "${roleData.name}" eklendi`)
      }
    }

    console.log("\nTüm roller başarıyla eklendi/güncellendi!")
  } catch (error) {
    console.error("Hata:", error)
  } finally {
    await prisma.$disconnect()
  }
}

addRoles()
