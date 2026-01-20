// Vercel post-build script
// Bu script build sonrası çalışır (opsiyonel)

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function postBuild() {
  try {
    console.log('🔍 Veritabanı bağlantısı kontrol ediliyor...')
    
    // Basit bir test query
    await prisma.$connect()
    const result = await prisma.$queryRaw`SELECT 1 as test`
    
    console.log('✅ Veritabanı bağlantısı başarılı!')
    console.log('✅ Build tamamlandı ve veritabanı hazır!')
  } catch (error) {
    console.error('⚠️  Veritabanı bağlantı hatası (build devam ediyor):', error.message)
    // Hata olsa bile build devam etsin
  } finally {
    await prisma.$disconnect()
  }
}

// Script sadece Vercel'de çalıştırılacaksa
if (process.env.VERCEL) {
  postBuild().catch(console.error)
}
