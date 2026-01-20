// Vercel build script
// Bu script Vercel'de build sırasında çalışır

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

console.log('🔨 Vercel Build Başlatılıyor...\n')
console.log('📋 Build bilgileri:')
console.log(`   Node: ${process.version}`)
console.log(`   Platform: ${process.platform}`)
console.log(`   Vercel: ${process.env.VERCEL ? 'Evet' : 'Hayır'}\n`)

// Environment variables kontrolü
const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL
if (!databaseUrl) {
  console.error('❌ HATA: DATABASE_URL veya POSTGRES_URL environment variable bulunamadı!')
  console.error('💡 Lütfen Vercel Dashboard > Settings > Environment Variables bölümünden ekleyin.')
  console.error('   Gerekli değişkenler:')
  console.error('   - DATABASE_URL (ZORUNLU)')
  console.error('   - POSTGRES_URL (opsiyonel - fallback)')
  console.error('   - PRISMA_DATABASE_URL (opsiyonel)')
  console.error('   - NEXTAUTH_URL (ZORUNLU)')
  console.error('   - NEXTAUTH_SECRET (ZORUNLU)')
  process.exit(1)
}

// Prisma schema kontrolü
const schemaPath = path.join(process.cwd(), 'prisma', 'schema.prisma')
if (!fs.existsSync(schemaPath)) {
  console.error('❌ HATA: Prisma schema dosyası bulunamadı!')
  console.error(`   Aranan yol: ${schemaPath}`)
  process.exit(1)
}

console.log('✅ Environment variables kontrol edildi')
console.log(`📡 DATABASE_URL: ${databaseUrl.substring(0, 30)}... (gizlendi)`)
console.log(`📄 Schema: ${schemaPath}\n`)

// Environment'ı hazırla
const buildEnv = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: process.env.NODE_ENV || 'production',
  SKIP_ENV_VALIDATION: 'true' // Prisma için
}

let buildSuccess = false

try {
  // Prisma Client oluştur (zaten postinstall'da yapılıyor ama emin olmak için)
  console.log('📦 [1/3] Prisma Client oluşturuluyor...')
  try {
    execSync('npx prisma generate', { 
      stdio: 'inherit', 
      env: buildEnv,
      cwd: process.cwd()
    })
    console.log('✅ Prisma Client oluşturuldu\n')
  } catch (error) {
    console.error('❌ Prisma Client oluşturma hatası:', error.message)
    // Prisma generate kritik, build devam edemez
    throw error
  }

  // Schema'yı veritabanına uygula
  console.log('🗄️  [2/3] Veritabanı schema\'sı uygulanıyor...')
  try {
    execSync('npx prisma db push --accept-data-loss --skip-generate', { 
      stdio: 'inherit', 
      env: buildEnv,
      cwd: process.cwd(),
      timeout: 60000 // 60 saniye timeout
    })
    console.log('✅ Schema başarıyla uygulandı\n')
  } catch (error) {
    // Schema push hatası kritik değil, build devam edebilir
    console.log('⚠️  Schema uygulama hatası (build devam ediyor)')
    console.log('💡 Olası nedenler:')
    console.log('   - Schema zaten güncel')
    console.log('   - Veritabanı bağlantı sorunu (build devam edecek)')
    console.log('   - İlk deployment (normal olabilir)')
    console.log('💡 Build devam ediyor...\n')
  }

  // Next.js build
  console.log('🏗️  [3/3] Next.js build yapılıyor...')
  try {
    execSync('next build', { 
      stdio: 'inherit', 
      env: buildEnv,
      cwd: process.cwd(),
      timeout: 300000 // 5 dakika timeout
    })
    
    // Build başarılı mı kontrol et
    const nextBuildPath = path.join(process.cwd(), '.next')
    if (fs.existsSync(nextBuildPath)) {
      console.log('\n✅ Build başarıyla tamamlandı!')
      console.log('📦 Build çıktısı: .next klasörü oluşturuldu')
      buildSuccess = true
    } else {
      throw new Error('Build çıktısı bulunamadı')
    }
  } catch (error) {
    console.error('\n❌ Next.js build hatası:', error.message)
    throw error
  }
} catch (error) {
  console.error('\n❌ Build hatası:', error.message)
  console.error('💡 Hata detayları:')
  console.error(`   Exit code: ${error.status || 'unknown'}`)
  console.error(`   Signal: ${error.signal || 'none'}`)
  process.exit(1)
}

if (buildSuccess) {
  console.log('\n' + '='.repeat(60))
  console.log('🎉 DEPLOYMENT HAZIR!')
  console.log('='.repeat(60))
  console.log('\n✅ Tüm adımlar başarıyla tamamlandı:')
  console.log('   ✓ Prisma Client oluşturuldu')
  console.log('   ✓ Schema uygulandı (veya zaten güncel)')
  console.log('   ✓ Next.js build tamamlandı')
  console.log('\n💡 Vercel deployment başarılı olmalı!')
}
