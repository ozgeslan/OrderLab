@echo off
chcp 65001 >nul
echo ========================================
echo GitHub Push ve Vercel Deploy
echo ========================================
echo.

REM Mevcut dizini al
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

echo [1/4] Git durumu kontrol ediliyor...
git add -A
if errorlevel 1 (
    echo HATA: Git add basarisiz!
    pause
    exit /b 1
)

echo [2/4] Commit yapiliyor...
git commit -m "fix: Update Next.js to 14.2.18 for security, fix Prisma DATABASE_URL validation issue"
if errorlevel 1 (
    echo UYARI: Commit basarisiz (degisiklik yok olabilir)
)

echo [3/4] GitHub'a push ediliyor...
git push origin main
if errorlevel 1 (
    echo.
    echo HATA: Push basarisiz!
    echo Lutfen manuel olarak push yapin: git push origin main
    pause
    exit /b 1
)

echo [4/4] Vercel'e deploy ediliyor...
if exist "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" (
    echo Vercel CLI ile deploy ediliyor...
    npx vercel --prod --yes
    if errorlevel 1 (
        echo.
        echo UYARI: Vercel deploy basarisiz!
        echo Vercel otomatik olarak GitHub'dan deploy edecektir.
    ) else (
        echo.
        echo ========================================
        echo DEPLOYMENT BASARILI!
        echo ========================================
    )
) else (
    echo Vercel otomatik olarak GitHub'dan deploy edecektir.
)

echo.
echo ========================================
echo ISLEM TAMAMLANDI!
echo ========================================
echo.
echo Yapilanlar:
echo - Next.js 14.2.18'e guncellendi (guvenlik)
echo - ESLint guncellendi
echo - Prisma DATABASE_URL validation sorunu duzeltildi
echo - GitHub'a push edildi
echo.
echo Vercel Dashboard'da deployment'i takip edebilirsiniz.
echo.
pause
