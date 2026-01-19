@echo off
REM Script'in bulunduğu dizine geç
cd /d "%~dp0"
echo Script konumu: %CD%
echo.

REM package.json'ı bul - önce mevcut dizinde, sonra bir üst dizinde
if exist package.json (
    echo package.json bulundu: %CD%
    goto :found
)

cd ..
if exist package.json (
    echo package.json bulundu: %CD%
    goto :found
)

echo HATA: package.json bulunamadi!
echo Mevcut dizin: %CD%
echo Lutfen script'i package.json'in bulundugu klasorde calistirin.
pause
exit /b 1

:found
echo Calisma dizini: %CD%
echo.

echo ========================================
echo PostgreSQL Migration Setup
echo ========================================
echo.

REM .env dosyasini kontrol et
if not exist .env (
    echo [1/5] .env dosyasi olusturuluyor...
    (
        echo DATABASE_URL="postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require"
        echo POSTGRES_URL="postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require"
        echo PRISMA_DATABASE_URL="prisma+postgres://accelerate.prisma-data.net/?api_key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqd3RfaWQiOjEsInNlY3VyZV9rZXkiOiJza19pemtNaHUyc2VJd0hoeHBTYmgwZFkiLCJhcGlfa2V5IjoiMDFLRkFIUk4yWUZUN0NTVkZIV0I4VzlaWDkiLCJ0ZW5hbnRfaWQiOiI3NjI4OTEzODg0NGVmZGQ1NjUzYTUyZDQzZDUwNDA0ZjUwNWFlMWFkOGU0ODg5ZjdiOTVlYWZiNjIxMDQxMzdmIiwiaW50ZXJuYWxfc2VjcmV0IjoiZWQ4N2E1ZWUtNWE4OS00M2Y4LWJjZTUtMzJmZjkxMTJhZDZlIn0.pnJ4CPCCZr1Kj4nYiTDB017Sb1w6GY2M2DDKxbB4Jac"
        echo NEXTAUTH_URL="http://localhost:3000"
        echo NEXTAUTH_SECRET="your-secret-key-change-this-in-production"
        echo NODE_ENV="development"
    ) > .env
    echo .env dosyasi olusturuldu!
) else (
    echo [1/5] .env dosyasi zaten mevcut, guncelleniyor...
    REM .env dosyasinda DATABASE_URL'i guncelle
    powershell -Command "(Get-Content .env) -replace 'DATABASE_URL=.*', 'DATABASE_URL=\"postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require\"' | Set-Content .env"
    echo .env dosyasi guncellendi!
)
echo.

echo [2/5] Paketler yukleniyor...
call npm install
if errorlevel 1 (
    echo HATA: Paket yukleme basarisiz!
    pause
    exit /b 1
)
echo.

echo [3/5] Prisma Client olusturuluyor...
call npx prisma generate
if errorlevel 1 (
    echo HATA: Prisma Client olusturma basarisiz!
    pause
    exit /b 1
)
echo.

echo [4/5] Veritabani schema'si uygulaniyor...
call npx prisma db push
if errorlevel 1 (
    echo HATA: Schema uygulama basarisiz!
    echo Alternatif olarak migration deneyin: npx prisma migrate dev --name init_postgresql
    pause
    exit /b 1
)
echo.

echo [5/5] Seed verileri yukleniyor (opsiyonel)...
call npm run seed
if errorlevel 1 (
    echo UYARI: Seed calistirma basarisiz (bu normal olabilir)
)
echo.

echo ========================================
echo PostgreSQL Migration Tamamlandi!
echo ========================================
echo.
echo Simdi development server'i baslatabilirsiniz:
echo   npm run dev
echo.
echo Veya mevcut SQLite sezon verilerini migrate etmek icin:
echo   npm run migrate:sqlite-to-postgres
echo.
pause
