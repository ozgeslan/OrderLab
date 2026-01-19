const { PrismaClient } = require('@prisma/client')
const path = require('path')

// better-sqlite3'ü opsiyonel olarak yükle
let Database = null
let sqliteDb = null

try {
  Database = require('better-sqlite3')
} catch (error) {
  console.log('⚠️  better-sqlite3 yüklü değil.')
  console.log('💡 Sadece PostgreSQL schema migration yapılacak.')
}

// PostgreSQL bağlantısı (hedef)
const postgresPrisma = new PrismaClient()

// SQLite bağlantısı (kaynak - sadece sezon verileri için)
const sqliteDbPath = path.join(__dirname, '../prisma/dev.db')

// SQLite'tan sadece sezon verilerini okuma fonksiyonu
function readSeasonsFromSQLite() {
  if (!sqliteDb) {
    return []
  }
  
  try {
    const rows = sqliteDb.prepare(`SELECT * FROM seasons`).all()
    console.log(`  ✓ seasons: ${rows.length} kayıt okundu`)
    return rows
  } catch (error) {
    if (error.message.includes('no such table')) {
      console.log(`  ⚠ seasons: Tablo bulunamadı`)
      return []
    }
    throw error
  }
}

// Veri formatını düzelt (SQLite -> PostgreSQL)
function formatDataForPostgres(row) {
  const formatted = { ...row }
  
  // DateTime alanlarını Date objesine çevir
  Object.keys(formatted).forEach(key => {
    if (key.includes('At') || key.includes('Date')) {
      if (formatted[key]) {
        formatted[key] = new Date(formatted[key])
      }
    }
    // Boolean alanlarını düzelt
    if (typeof formatted[key] === 'number' && (key.includes('is') || key.includes('Is'))) {
      formatted[key] = Boolean(formatted[key])
    }
  })
  
  return formatted
}

// PostgreSQL'e sezon yazma fonksiyonu
async function writeSeasonsToPostgreSQL(rows) {
  if (rows.length === 0) {
    console.log(`  ⏭ seasons: Veri yok, atlanıyor`)
    return 0
  }

  try {
    const model = postgresPrisma.season
    if (!model) {
      console.log(`  ⚠ seasons: Prisma model bulunamadı`)
      return 0
    }

    const formattedData = rows.map(row => formatDataForPostgres(row))
    
    await model.createMany({
      data: formattedData,
      skipDuplicates: true
    })

    console.log(`  ✅ seasons: ${rows.length} kayıt başarıyla migrate edildi`)
    return rows.length
  } catch (error) {
    console.error(`  ❌ seasons: Hata -`, error.message)
    return 0
  }
}

// Ana migration fonksiyonu
async function migrate() {
  console.log('🚀 SQLite -> PostgreSQL Migration (Sadece Sezon Verileri)\n')
  console.log(`📂 SQLite DB: ${sqliteDbPath}`)
  console.log(`🔗 PostgreSQL: ${process.env.DATABASE_URL?.replace(/:[^:@]+@/, ':****@')}\n`)

  // SQLite bağlantısını test et (opsiyonel)
  if (Database) {
    try {
      sqliteDb = new Database(sqliteDbPath, { readonly: true })
      console.log('✅ SQLite bağlantısı başarılı')
    } catch (error) {
      console.log('⚠️  SQLite DB bulunamadı veya açılamadı')
      console.log('💡 Sadece PostgreSQL schema migration yapılacak\n')
      sqliteDb = null
    }
  } else {
    console.log('⚠️  better-sqlite3 yüklü değil')
    console.log('💡 Sadece PostgreSQL schema migration yapılacak\n')
  }

  // PostgreSQL bağlantısını test et
  try {
    await postgresPrisma.$connect()
    console.log('✅ PostgreSQL bağlantısı başarılı\n')
  } catch (error) {
    console.error('❌ PostgreSQL bağlantı hatası:', error.message)
    console.error('💡 Lütfen .env dosyasında DATABASE_URL değişkenini kontrol edin')
    process.exit(1)
  }

  // Sadece sezon verilerini migrate et
  if (sqliteDb) {
    console.log('📦 Sezon verileri migrate ediliyor...\n')
    
    try {
      const seasons = readSeasonsFromSQLite()
      if (seasons.length > 0) {
        await writeSeasonsToPostgreSQL(seasons)
      } else {
        console.log('ℹ️  SQLite\'ta sezon verisi bulunamadı')
      }
    } catch (error) {
      console.error('❌ Sezon migration hatası:', error.message)
    }
  } else {
    console.log('ℹ️  SQLite veritabanı bulunamadı, sezon verileri migrate edilemedi')
    console.log('💡 Sezon verilerini manuel olarak ekleyebilirsiniz\n')
  }

  // Temizlik
  if (sqliteDb) {
    sqliteDb.close()
  }
  await postgresPrisma.$disconnect()
  
  console.log('\n✨ Migration tamamlandı!')
  console.log('\n💡 Şimdi şu komutları çalıştırın:')
  console.log('   1. npm install (better-sqlite3 olmadan)')
  console.log('   2. npx prisma generate')
  console.log('   3. npx prisma db push')
}

// Script çalıştır
migrate()
  .catch((error) => {
    console.error('\n❌ Migration hatası:', error)
    process.exit(1)
  })
