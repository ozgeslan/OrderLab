@echo off
chcp 65001 >nul
echo ========================================
echo Vercel Deployment - Otomatik Push
echo ========================================
echo.

REM Mevcut dizini al
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

REM Git durumunu kontrol et
echo [1/5] Git durumu kontrol ediliyor...
git rev-parse --git-dir >nul 2>&1
if errorlevel 1 (
    echo Git repository bulunamadi. Git init yapiliyor...
    git init
    if errorlevel 1 (
        echo HATA: Git init basarisiz!
        pause
        exit /b 1
    )
)

REM Remote kontrolü
echo [2/5] Remote repository kontrol ediliyor...
git remote | findstr /C:"origin" >nul 2>&1
if errorlevel 1 (
    echo Remote repository ekleniyor...
    git remote add origin https://github.com/ozgeslan/OrderLab.git
    if errorlevel 1 (
        echo HATA: Remote ekleme basarisiz!
        pause
        exit /b 1
    )
)

REM Branch'i main olarak ayarla
echo [3/5] Branch ayarlaniyor...
git branch -M main

REM Değişiklikleri ekle
echo [4/5] Degisiklikler ekleniyor...
git add .
if errorlevel 1 (
    echo HATA: Git add basarisiz!
    pause
    exit /b 1
)

REM Commit yap
echo [5/5] Commit yapiliyor...
git commit -m "Vercel deployment ready - Enhanced build script and optimizations"
if errorlevel 1 (
    echo UYARI: Commit basarisiz (degisiklik yok olabilir)
)

REM Push et
echo.
echo ========================================
echo GitHub'a push ediliyor...
echo ========================================
git push -u origin main
if errorlevel 1 (
    echo.
    echo ========================================
    echo HATA: Push basarisiz!
    echo ========================================
    echo.
    echo Olasi nedenler:
    echo - GitHub credentials eksik
    echo - Network hatasi
    echo - Repository permissions sorunu
    echo.
    echo MANUEL PUSH ICIN:
    echo 1. GitHub Desktop kullanin
    echo 2. Veya terminal'de: git push -u origin main
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================
echo Push Tamamlandi!
echo ========================================
echo.
echo Simdi yapmaniz gerekenler:
echo 1. Vercel Dashboard'a gidin: https://vercel.com/dashboard
echo 2. Settings ^> Environment Variables
echo 3. Gerekli environment variables'lari ekleyin:
echo    - DATABASE_URL
echo    - POSTGRES_URL
echo    - PRISMA_DATABASE_URL
echo    - NEXTAUTH_URL
echo    - NEXTAUTH_SECRET
echo    - NODE_ENV
echo 4. Her degisken icin Production, Preview, Development checkbox'larini isaretleyin
echo 5. Deployments sekmesine gidin ve "Redeploy" yapin
echo.
echo Detayli rehber: VERCEL-SETUP-CHECKLIST.md
echo.
pause
