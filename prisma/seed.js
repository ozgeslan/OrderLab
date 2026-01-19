const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Veritabani seed islemi basladi...')

  // Admin rolü oluştur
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
  } else {
    console.log('ℹ️  Admin rolü zaten mevcut')
  }

  // Admin kullanıcısı oluştur
  const adminEmail = 'admin@orderlab.com'
  // Daha güvenli varsayılan şifre (production'da mutlaka değiştirin!)
  const adminPassword = 'OrderLab2024!Secure'
  
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail }
  })

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10)
    
    await prisma.user.create({
      data: {
        name: 'Admin',
        email: adminEmail,
        password: hashedPassword,
        role: 'admin',
        roleId: adminRole.id,
        status: 'Aktif',
        isHeadOfficeStaff: true
      }
    })
    console.log('✅ Admin kullanıcısı oluşturuldu')
    console.log('📧 Email: admin@orderlab.com')
    console.log('🔑 Şifre: OrderLab2024!Secure')
    console.log('⚠️  ÖNEMLİ: Production ortamında mutlaka şifreyi değiştirin!')
  } else {
    console.log('ℹ️  Admin kullanıcısı zaten mevcut')
    console.log('📧 Email: admin@orderlab.com')
    console.log('💡 Şifreyi değiştirmek için admin panelinden "Şifre Değiştir" butonunu kullanın')
  }

  console.log('✨ Seed islemi tamamlandi!')
}

main()
  .catch((e) => {
    console.error('❌ Seed hatasi:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

