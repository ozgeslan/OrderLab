@echo off
chcp 65001 >nul
echo ========================================
echo GitHub Push Script
echo ========================================
echo.

REM Mevcut dizini al (script'in bulunduğu dizin)
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

echo Mevcut dizin: %CD%
echo.

REM Git durumunu kontrol et
echo [1/3] Git durumu kontrol ediliyor...
git rev-parse --git-dir >nul 2>&1
if errorlevel 1 (
    echo HATA: Bu dizin bir git repository degil!
    echo Lutfen app klasorune gidin ve tekrar deneyin.
    pause
    exit /b 1
)

REM Değişiklikleri ekle
echo [2/3] Degisiklikler ekleniyor...
git add -A
if errorlevel 1 (
    echo HATA: Git add basarisiz!
    pause
    exit /b 1
)

REM Commit yap
echo [3/3] Commit yapiliyor...
git commit -m "fix: Update Next.js to 14.2.18 for security, fix Prisma DATABASE_URL validation issue"
if errorlevel 1 (
    echo UYARI: Commit basarisiz (degisiklik yok olabilir veya zaten commit edilmis)
    git status --short
)

REM Push et
echo.
echo ========================================
echo GitHub'a push ediliyor...
echo ========================================
git push origin main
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
    echo - Henuz commit yok (once commit yapin)
    echo.
    echo Durum kontrolu:
    git status
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================
echo PUSH BASARILI!
echo ========================================
echo.
echo Vercel otomatik olarak yeni deployment baslatacaktir.
echo Vercel Dashboard'dan takip edebilirsiniz.
echo.
pause
