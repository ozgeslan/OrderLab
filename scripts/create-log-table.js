const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  try {
    console.log('🔄 Log tablosu oluşturuluyor...')
    
    // PostgreSQL için CREATE TABLE IF NOT EXISTS kullan
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "logs" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT,
        "userName" TEXT,
        "userEmail" TEXT,
        "action" TEXT NOT NULL,
        "entity" TEXT,
        "entityId" TEXT,
        "description" TEXT,
        "ipAddress" TEXT,
        "userAgent" TEXT,
        "method" TEXT,
        "path" TEXT,
        "statusCode" INTEGER,
        "requestData" TEXT,
        "responseData" TEXT,
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)
    
    console.log('✅ Log tablosu oluşturuldu!')
    
    // Index'leri oluştur
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "logs_userId_idx" ON "logs"("userId")
    `)
    
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "logs_action_idx" ON "logs"("action")
    `)
    
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "logs_createdAt_idx" ON "logs"("createdAt")
    `)
    
    console.log('✅ Index\'ler oluşturuldu!')
    console.log('💡 Şimdi dev server\'ı yeniden başlatın.')
    
  } catch (error) {
    console.error('❌ Hata:', error.message)
    if (error.code === 'P1001') {
      console.error('⚠️  Veritabanı bağlantı hatası. Dev server\'ı durdurun ve tekrar deneyin.')
    }
  } finally {
    await prisma.$disconnect()
  }
}

main()
