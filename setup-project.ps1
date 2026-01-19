# Proje Kurulum Scripti
# Bu script projeyi tüm bileşenleriyle ayağa kaldırır

Write-Host "=== Proje Kurulum Başlatılıyor ===" -ForegroundColor Green

# 1. Bağımlılıkları yükle
Write-Host "`n1. Bağımlılıklar yükleniyor..." -ForegroundColor Yellow
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "HATA: npm install başarısız oldu!" -ForegroundColor Red
    exit 1
}

# 2. Prisma client'ı oluştur
Write-Host "`n2. Prisma client oluşturuluyor..." -ForegroundColor Yellow
npx prisma generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "HATA: prisma generate başarısız oldu!" -ForegroundColor Red
    exit 1
}

# 3. Veritabanı migrationlarını uygula
Write-Host "`n3. Veritabanı migrationları uygulanıyor..." -ForegroundColor Yellow
npx prisma migrate deploy
if ($LASTEXITCODE -ne 0) {
    Write-Host "UYARI: migrate deploy başarısız oldu, db push deneniyor..." -ForegroundColor Yellow
    npx prisma db push
    if ($LASTEXITCODE -ne 0) {
        Write-Host "HATA: Veritabanı güncellemesi başarısız oldu!" -ForegroundColor Red
        exit 1
    }
}

Write-Host "`n=== Kurulum Tamamlandı! ===" -ForegroundColor Green
Write-Host "`nDevelopment server'ı başlatmak için: npm run dev" -ForegroundColor Cyan
