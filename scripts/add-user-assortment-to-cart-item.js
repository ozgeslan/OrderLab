const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  try {
    console.log('Checking cart_items table...')
    
    // Önce tablonun var olup olmadığını kontrol et (PostgreSQL)
    let tableExists = false
    try {
      const tableInfo = await prisma.$queryRawUnsafe(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'cart_items' AND table_schema = 'public';
      `)
      tableExists = Array.isArray(tableInfo) && tableInfo.length > 0
    } catch (e) {
      if (e.message && (e.message.includes('does not exist') || e.message.includes('relation'))) {
        console.log('⚠️  cart_items table does not exist. Please run Prisma migrations first.')
        console.log('Run: npx prisma migrate dev')
        return
      }
      throw e
    }
    
    if (!tableExists) {
      console.log('⚠️  cart_items table does not exist. Please run Prisma migrations first.')
      console.log('Run: npx prisma migrate dev')
      return
    }
    
    console.log('Adding userAssortmentId column to cart_items table...')
    
    // Kolonun var olup olmadığını kontrol et (PostgreSQL)
    const tableInfo = await prisma.$queryRawUnsafe(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'cart_items' AND table_schema = 'public';
    `)
    
    const hasColumn = tableInfo.some((col) => col.column_name === 'userAssortmentId')
    
    if (!hasColumn) {
      // PostgreSQL'de ALTER TABLE ile kolon ekle
      await prisma.$executeRawUnsafe(`
        ALTER TABLE cart_items ADD COLUMN "userAssortmentId" TEXT;
      `)
      console.log('Column added successfully!')
    } else {
      console.log('Column already exists, skipping...')
    }
    
    // Index ekle (PostgreSQL'de IF NOT EXISTS kullan)
    try {
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS cart_items_userAssortmentId_idx ON cart_items("userAssortmentId");
      `)
      console.log('Index created successfully!')
    } catch (e) {
      if (e.message && e.message.includes('already exists')) {
        console.log('Index already exists, skipping...')
      } else {
        throw e
      }
    }
    
    console.log('Migration completed successfully!')
  } catch (error) {
    // Eğer kolon zaten varsa hata verme
    if (error.message && error.message.includes('duplicate column')) {
      console.log('Column already exists, migration skipped.')
    } else {
      throw error
    }
  }
}

main()
  .catch((e) => {
    console.error('Error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
