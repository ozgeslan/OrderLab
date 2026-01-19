@echo off
echo === Proje Kurulum Baslatiliyor ===

echo.
echo 1. Bagimliliklari yukleniyor...
call npm install
if errorlevel 1 (
    echo HATA: npm install basarisiz oldu!
    exit /b 1
)

echo.
echo 2. Prisma client olusturuluyor...
call npx prisma generate
if errorlevel 1 (
    echo HATA: prisma generate basarisiz oldu!
    exit /b 1
)

echo.
echo 3. Veritabani migrationlari uygulaniyor...
call npx prisma migrate deploy
if errorlevel 1 (
    echo UYARI: migrate deploy basarisiz oldu, db push deneniyor...
    call npx prisma db push
    if errorlevel 1 (
        echo HATA: Veritabani guncellemesi basarisiz oldu!
        exit /b 1
    )
)

echo.
echo === Kurulum Tamamlandi! ===
echo.
echo Development server'i baslatmak icin: npm run dev
pause
