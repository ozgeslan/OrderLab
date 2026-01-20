// Postinstall script - Prisma Client oluşturma
// Vercel'de DATABASE_URL henüz yüklenmemiş olabilir, bu yüzden geçici bir değer kullanıyoruz

const { execSync } = require('child_process')

const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === 'true'
const hasDatabaseUrl = !!(process.env.DATABASE_URL || process.env.POSTGRES_URL)

// DATABASE_URL yoksa, Prisma schema validation için geçici bir değer kullan
// Bu sadece validation için, gerçek bağlantı yapılmayacak
if (!hasDatabaseUrl) {
  // Prisma schema validation için geçici bir PostgreSQL URL formatı
  // Bu sadece schema parsing için kullanılacak, gerçek bağlantı yapılmayacak
  process.env.DATABASE_URL = 'postgresql://user:password@localhost:5432/db?schema=public'
  if (isVercel) {
    console.log('⚠️  Vercel build: DATABASE_URL henüz yüklenmemiş, geçici değer kullanılıyor')
    console.log('💡 vercel-build.js script\'i gerçek DATABASE_URL ile Prisma Client\'ı tekrar oluşturacak')
  } else {
    console.log('⚠️  DATABASE_URL bulunamadı, geçici değer kullanılıyor (sadece schema validation için)')
  }
}

try {
  console.log('📦 Prisma Client oluşturuluyor...')
  execSync('npx prisma generate', { 
    stdio: 'inherit',
    env: process.env
  })
  console.log('✅ Prisma Client oluşturuldu')
} catch (error) {
  console.error('❌ Prisma Client oluşturma hatası:', error.message)
  // Postinstall hatası build'i durdurmamalı, sadece uyarı ver
  console.log('💡 Build devam edecek, vercel-build.js Prisma Client\'ı tekrar oluşturacak')
  process.exit(0) // Hata olsa bile 0 döndür (build devam etsin)
}
