const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  try {
    console.log('Creating cart and cart_items tables...')
    
    // Carts tablosunu oluştur
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS carts (
          id TEXT NOT NULL PRIMARY KEY,
          "userId" TEXT NOT NULL,
          "seasonId" TEXT NOT NULL,
          "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY ("userId") REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY ("seasonId") REFERENCES seasons(id) ON DELETE CASCADE,
          UNIQUE("userId", "seasonId")
        );
      `)
      console.log('✅ carts table created')
    } catch (e) {
      if (e.message && e.message.includes('already exists')) {
        console.log('ℹ️  carts table already exists')
      } else {
        throw e
      }
    }
    
    // Cart items tablosunu oluştur
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS cart_items (
          id TEXT NOT NULL PRIMARY KEY,
          "cartId" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          "assortmentId" TEXT,
          "userAssortmentId" TEXT,
          "locationId" TEXT,
          quantity INTEGER NOT NULL DEFAULT 1,
          "addedBy" TEXT NOT NULL DEFAULT 'user',
          "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY ("cartId") REFERENCES carts(id) ON DELETE CASCADE,
          FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
          FOREIGN KEY ("assortmentId") REFERENCES assortments(id) ON DELETE SET NULL,
          FOREIGN KEY ("userAssortmentId") REFERENCES user_assortments(id) ON DELETE SET NULL,
          FOREIGN KEY ("locationId") REFERENCES customers(id) ON DELETE SET NULL
        );
      `)
      console.log('✅ cart_items table created')
    } catch (e) {
      if (e.message && e.message.includes('already exists')) {
        console.log('ℹ️  cart_items table already exists')
      } else {
        throw e
      }
    }
    
    // Index'leri oluştur
    try {
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS cart_items_cartId_idx ON cart_items("cartId");
      `)
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS cart_items_productId_idx ON cart_items("productId");
      `)
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS cart_items_userAssortmentId_idx ON cart_items("userAssortmentId");
      `)
      console.log('✅ Indexes created')
    } catch (e) {
      console.log('⚠️  Index creation warning:', e.message)
    }
    
    // Favorites tablosunu oluştur
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS favorites (
          id TEXT NOT NULL PRIMARY KEY,
          "userId" TEXT NOT NULL,
          "productId" TEXT NOT NULL,
          "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY ("userId") REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE CASCADE,
          UNIQUE("userId", "productId")
        );
      `)
      console.log('✅ favorites table created')
    } catch (e) {
      if (e.message && e.message.includes('already exists')) {
        console.log('ℹ️  favorites table already exists')
      } else {
        throw e
      }
    }
    
    // User assortments tablosunu oluştur
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS user_assortments (
          id TEXT NOT NULL PRIMARY KEY,
          "userId" TEXT NOT NULL,
          name TEXT NOT NULL,
          "productGroup" TEXT,
          gender TEXT,
          "sizeDistribution" TEXT,
          "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY ("userId") REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE("userId", name)
        );
      `)
      console.log('✅ user_assortments table created')
    } catch (e) {
      if (e.message && e.message.includes('already exists')) {
        console.log('ℹ️  user_assortments table already exists')
      } else {
        throw e
      }
    }
    
    // User assortment items tablosunu oluştur
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS user_assortment_items (
          id TEXT NOT NULL PRIMARY KEY,
          "userAssortmentId" TEXT NOT NULL,
          "sizeUS" TEXT NOT NULL,
          quantity INTEGER NOT NULL,
          "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY ("userAssortmentId") REFERENCES user_assortments(id) ON DELETE CASCADE,
          UNIQUE("userAssortmentId", "sizeUS")
        );
      `)
      console.log('✅ user_assortment_items table created')
    } catch (e) {
      if (e.message && e.message.includes('already exists')) {
        console.log('ℹ️  user_assortment_items table already exists')
      } else {
        throw e
      }
    }
    
    console.log('✅ All tables created successfully!')
  } catch (error) {
    console.error('❌ Error:', error)
    throw error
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
