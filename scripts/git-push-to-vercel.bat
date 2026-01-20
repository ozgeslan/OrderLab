@echo off
echo ========================================
echo GitHub'a Push ve Vercel Deployment
echo ========================================
echo.

REM Git durumunu kontrol et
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

REM Değişiklikleri ekle
echo [1/4] Degisiklikler ekleniyor...
git add .
if errorlevel 1 (
    echo HATA: Git add basarisiz!
    pause
    exit /b 1
)

REM Commit yap
echo [2/4] Commit yapiliyor...
git commit -m "Vercel deployment ready - PostgreSQL migration completed"
if errorlevel 1 (
    echo UYARI: Commit basarisiz (degisiklik yok olabilir)
)

REM Remote kontrolü
git remote | findstr /C:"origin" >nul 2>&1
if errorlevel 1 (
    echo [3/4] Remote repository ekleniyor...
    git remote add origin https://github.com/ozgeslan/OrderLab.git
    if errorlevel 1 (
        echo HATA: Remote ekleme basarisiz!
        pause
        exit /b 1
    )
) else (
    echo [3/4] Remote repository zaten mevcut
)

REM Branch'i main olarak ayarla
git branch -M main

REM Push et
echo [4/4] GitHub'a push ediliyor...
git push -u origin main
if errorlevel 1 (
    echo HATA: Push basarisiz!
    echo.
    echo Olası nedenler:
    echo - GitHub credentials eksik
    echo - Repository zaten farklı bir remote'a bağlı
    echo - Network hatası
    pause
    exit /b 1
)

echo.
echo ========================================
echo Push Tamamlandi!
echo ========================================
echo.
echo Simdi yapmaniz gerekenler:
echo 1. Vercel Dashboard'a gidin
echo 2. Settings ^> Environment Variables
echo 3. Gerekli environment variables'lari ekleyin
echo 4. Deploy butonuna tiklayin
echo.
pause
