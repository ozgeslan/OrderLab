@echo off
chcp 65001 >nul
echo ========================================
echo Proje Kurulum Baslatiliyor...
echo ========================================
echo.

REM Mevcut dizini kontrol et
if not exist "package.json" (
    echo HATA: package.json bulunamadi!
    echo Lutfen bu script'i proje dizininde (package.json'in oldugu dizinde) calistirin.
    echo.
    pause
    exit /b 1
)

echo [1/4] Bagimliliklari yukleniyor...
call npm install
if errorlevel 1 (
    echo.
    echo HATA: npm install basarisiz oldu!
    pause
    exit /b 1
)

echo.
echo [2/4] Prisma client olusturuluyor...
call npx prisma generate
if errorlevel 1 (
    echo.
    echo HATA: prisma generate basarisiz oldu!
    pause
    exit /b 1
)

echo.
echo [3/4] Veritabani migrationlari uygulaniyor...
call npx prisma migrate deploy
if errorlevel 1 (
    echo.
    echo UYARI: migrate deploy basarisiz oldu, db push deneniyor...
    call npx prisma db push
    if errorlevel 1 (
        echo.
        echo HATA: Veritabani guncellemesi basarisiz oldu!
        pause
        exit /b 1
    )
)

echo.
echo ========================================
echo Kurulum Basariyla Tamamlandi!
echo ========================================
echo.
echo Development server'i baslatmak icin: npm run dev
echo.
pause
