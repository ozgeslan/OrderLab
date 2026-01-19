@echo off
chcp 65001 >nul
echo ========================================
echo Development Server Baslatiliyor...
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

REM Port 3000'i kullanan process'leri durdur
echo Port 3000'i temizleniyor...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)

REM Port 3001'i kullanan process'leri durdur
echo Port 3001'i temizleniyor...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3001 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)

timeout /t 2 /nobreak >nul

echo.
echo Development server baslatiliyor...
echo.
call npm run dev
