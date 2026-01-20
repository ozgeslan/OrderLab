// Build durumunu kontrol etmek için script
// Vercel deployment sonrası çalıştırılabilir

const fs = require('fs')
const path = require('path')

console.log('🔍 Build Durumu Kontrol Ediliyor...\n')

const checks = {
  prismaClient: false,
  nextBuild: false,
  envVars: false
}

// 1. Prisma Client kontrolü
const prismaClientPath = path.join(process.cwd(), 'node_modules', '.prisma', 'client')
if (fs.existsSync(prismaClientPath)) {
  checks.prismaClient = true
  console.log('✅ Prisma Client bulundu')
} else {
  console.log('❌ Prisma Client bulunamadı')
}

// 2. Next.js build kontrolü
const nextBuildPath = path.join(process.cwd(), '.next')
if (fs.existsSync(nextBuildPath)) {
  checks.nextBuild = true
  console.log('✅ Next.js build çıktısı bulundu')
} else {
  console.log('❌ Next.js build çıktısı bulunamadı')
}

// 3. Environment variables kontrolü
const requiredEnvVars = ['DATABASE_URL', 'NEXTAUTH_URL', 'NEXTAUTH_SECRET']
const missingVars = requiredEnvVars.filter(varName => !process.env[varName])

if (missingVars.length === 0) {
  checks.envVars = true
  console.log('✅ Gerekli environment variables mevcut')
} else {
  console.log(`❌ Eksik environment variables: ${missingVars.join(', ')}`)
}

console.log('\n' + '='.repeat(60))
if (checks.prismaClient && checks.nextBuild && checks.envVars) {
  console.log('🎉 TÜM KONTROLLER BAŞARILI!')
  console.log('='.repeat(60))
  process.exit(0)
} else {
  console.log('⚠️  BAZI KONTROLLER BAŞARISIZ')
  console.log('='.repeat(60))
  process.exit(1)
}
