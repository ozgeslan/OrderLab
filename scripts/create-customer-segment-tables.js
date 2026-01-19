const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  try {
    console.log('🔄 Customer Segment tabloları oluşturuluyor...')
    
    // CustomerSegment tablosunu kontrol et ve oluştur
    try {
      await prisma.$queryRaw`SELECT 1 FROM customer_segments LIMIT 1`
      console.log('ℹ️  customer_segments tablosu zaten mevcut.')
    } catch (error) {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "customer_segments" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "customerId" TEXT NOT NULL,
          "segmentId" TEXT NOT NULL,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          FOREIGN KEY ("segmentId") REFERENCES "segments"("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
      `)
      console.log('✅ customer_segments tablosu oluşturuldu!')
      
      await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "customer_segments_customerId_segmentId_key" ON "customer_segments"("customerId", "segmentId")`)
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "customer_segments_customerId_idx" ON "customer_segments"("customerId")`)
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "customer_segments_segmentId_idx" ON "customer_segments"("segmentId")`)
      console.log('✅ Index\'ler oluşturuldu!')
    }
    
    // ProductSegment tablosunu kontrol et ve oluştur
    try {
      await prisma.$queryRaw`SELECT 1 FROM product_segments LIMIT 1`
      console.log('ℹ️  product_segments tablosu zaten mevcut.')
    } catch (error) {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "product_segments" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "productId" TEXT NOT NULL,
          "seasonId" TEXT NOT NULL,
          "segmentId" TEXT NOT NULL,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          FOREIGN KEY ("seasonId") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          FOREIGN KEY ("segmentId") REFERENCES "segments"("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
      `)
      console.log('✅ product_segments tablosu oluşturuldu!')
      
      await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "product_segments_productId_seasonId_segmentId_key" ON "product_segments"("productId", "seasonId", "segmentId")`)
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "product_segments_productId_seasonId_idx" ON "product_segments"("productId", "seasonId")`)
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "product_segments_segmentId_idx" ON "product_segments"("segmentId")`)
      console.log('✅ Index\'ler oluşturuldu!')
    }
    
    console.log('✅ Tüm tablolar hazır!')
    
  } catch (error) {
    console.error('❌ Hata:', error.message)
    console.error('Stack:', error.stack)
  } finally {
    await prisma.$disconnect()
  }
}

main()
