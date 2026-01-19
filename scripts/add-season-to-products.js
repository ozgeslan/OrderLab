// Migration script: Product tablosuna seasonId ekle
// Mevcut ürünleri ilk aktif sezona atar

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function main() {
  console.log('Migration başlatılıyor: Product tablosuna seasonId ekleniyor...')

  try {
    // 1. İlk aktif sezonu bul
    let season = await prisma.season.findFirst({
      where: { status: 'Aktif' },
      orderBy: { createdAt: 'desc' }
    })

    // Aktif sezon yoksa herhangi bir sezon bul
    if (!season) {
      season = await prisma.season.findFirst({
        orderBy: { createdAt: 'desc' }
      })
    }

    if (!season) {
      console.log('HATA: Hiç sezon bulunamadı! Önce bir sezon oluşturun.')
      process.exit(1)
    }

    console.log(`Kullanılacak sezon: ${season.code} (${season.id})`)

    // 2. Mevcut ürün sayısını kontrol et
    const productCount = await prisma.product.count()
    console.log(`Mevcut ürün sayısı: ${productCount}`)

    if (productCount === 0) {
      console.log('Mevcut ürün yok, migration tamamlandı.')
      return
    }

    // 3. Mevcut ürünlerin seasonId'sini kontrol et (eğer varsa)
    const productsWithoutSeason = await prisma.$queryRaw`
      SELECT COUNT(*) as count FROM products WHERE seasonId IS NULL OR seasonId = ''
    `
    
    console.log(`SeasonId olmayan ürün sayısı: ${productsWithoutSeason[0]?.count || 0}`)

    // 4. Tüm ürünlere seasonId ata (eğer yoksa)
    const result = await prisma.$executeRaw`
      UPDATE products SET seasonId = ${season.id} WHERE seasonId IS NULL OR seasonId = ''
    `
    
    console.log(`Güncellenen ürün sayısı: ${result}`)
    console.log('Migration başarıyla tamamlandı!')

  } catch (error) {
    console.error('Migration hatası:', error)
    process.exit(1)
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
