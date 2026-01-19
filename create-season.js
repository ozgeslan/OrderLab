const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  // Önce mevcut sezonları kontrol et
  const existingSeasons = await prisma.season.findMany()
  console.log('Mevcut sezonlar:', existingSeasons.length)

  if (existingSeasons.length === 0) {
    // Sezon oluştur
    const season = await prisma.season.create({
      data: {
        code: 'TEST2025',
        name: 'Test Sezonu 2025',
        status: 'Aktif',
        visibleToCustomer: true
      }
    })
    console.log('✅ Sezon oluşturuldu:', season)
  } else {
    console.log('ℹ️ Sezon zaten mevcut:', existingSeasons[0])
  }

  // Admin kullanıcısını kontrol et
  const admin = await prisma.user.findUnique({
    where: { email: 'admin@orderlab.com' }
  })

  if (!admin) {
    const bcrypt = require('bcryptjs')
    const hashedPassword = await bcrypt.hash('admin123', 10)
    
    // Önce admin rolünü oluştur
    let adminRole = await prisma.role.findUnique({
      where: { name: 'admin' }
    })
    
    if (!adminRole) {
      adminRole = await prisma.role.create({
        data: {
          name: 'admin',
          description: 'Sistem yöneticisi',
          permissions: JSON.stringify(['all'])
        }
      })
      console.log('✅ Admin rolü oluşturuldu')
    }

    await prisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@orderlab.com',
        password: hashedPassword,
        role: 'admin',
        roleId: adminRole.id,
        status: 'Aktif',
        isHeadOfficeStaff: true
      }
    })
    console.log('✅ Admin kullanıcısı oluşturuldu')
    console.log('📧 Email: admin@orderlab.com')
    console.log('🔑 Şifre: admin123')
  } else {
    console.log('ℹ️ Admin kullanıcısı mevcut:', admin.email)
  }
}

main()
  .catch(e => console.error('Hata:', e))
  .finally(() => prisma.$disconnect())
