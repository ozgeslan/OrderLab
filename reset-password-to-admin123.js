const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function main() {
  try {
    console.log('🔄 Admin şifresi admin123 olarak güncelleniyor...')
    
    const newPassword = 'admin123'
    const hashedPassword = await bcrypt.hash(newPassword, 10)
    
    await prisma.user.update({
      where: { email: 'admin@orderlab.com' },
      data: { password: hashedPassword }
    })
    
    console.log('✅ Admin şifresi başarıyla güncellendi!')
    console.log('📧 Email: admin@orderlab.com')
    console.log('🔑 Şifre: admin123')
    console.log('⚠️  UYARI: Bu şifre güvenli değil! Production\'da mutlaka değiştirin!')
  } catch (error) {
    console.error('❌ Hata:', error.message)
    if (error.code === 'P2025') {
      console.error('⚠️  Admin kullanıcısı bulunamadı.')
    }
  } finally {
    await prisma.$disconnect()
  }
}

main()
