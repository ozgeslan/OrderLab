const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function testConnection() {
  console.log('🔍 PostgreSQL Bağlantı Testi Başlatılıyor...\n')
  console.log(`📡 DATABASE_URL: ${process.env.DATABASE_URL?.replace(/:[^:@]+@/, ':****@')}\n`)

  try {
    // Bağlantıyı test et
    await prisma.$connect()
    console.log('✅ PostgreSQL bağlantısı başarılı!\n')

    // Basit bir query çalıştır
    const result = await prisma.$queryRaw`SELECT 1 as test`
    console.log('✅ Query testi başarılı:', result)
    console.log('')

    // Tabloları kontrol et
    const tables = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `
    console.log(`📊 Toplam ${tables.length} tablo bulundu:`)
    tables.forEach((table, index) => {
      console.log(`   ${index + 1}. ${table.table_name}`)
    })
    console.log('')

    // Sezon tablosunu kontrol et
    try {
      const seasonCount = await prisma.season.count()
      console.log(`📅 Sezon tablosu: ${seasonCount} kayıt`)
    } catch (error) {
      console.log('⚠️  Sezon tablosu henüz oluşturulmamış veya erişilemiyor')
    }

    console.log('\n✨ Bağlantı testi tamamlandı - Her şey çalışıyor!')
  } catch (error) {
    console.error('❌ Bağlantı hatası:', error.message)
    console.error('\n💡 Kontrol edin:')
    console.error('   1. .env dosyasında DATABASE_URL doğru mu?')
    console.error('   2. PostgreSQL veritabanı erişilebilir mi?')
    console.error('   3. Schema uygulandı mı? (npx prisma db push)')
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

testConnection()
