# Proje Kurulum Talimatları

## Adım 1: .env Dosyası Oluşturun

`app` klasöründe `.env` dosyası oluşturun ve şu içeriği ekleyin:

```
DATABASE_URL="file:./prisma/dev.db"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-change-this-in-production"
NODE_ENV="development"
```

## Adım 2: Proje Dizinine Geçin

PowerShell veya Command Prompt'ta şu komutu çalıştırın:

```powershell
cd "C:\Users\ozge.aslan\OneDrive - OLKA Spor Malzemeleri Tic. A.Ş\Masaüstü\OrderLabÖZBETCAN\app\app"
```

## Adım 3: Bağımlılıkları Yükleyin

```powershell
npm install
```

## Adım 4: Prisma Client Oluşturun

```powershell
npx prisma generate
```

## Adım 5: Veritabanı Migrationlarını Uygulayın

```powershell
npx prisma migrate deploy
```

Eğer bu başarısız olursa:

```powershell
npx prisma db push
```

## Adım 6: Development Server'ı Başlatın

```powershell
npm run dev
```

## Alternatif: Batch Script Kullanımı

1. Windows Explorer'da `app` klasörüne gidin
2. `run-setup.bat` dosyasına çift tıklayın (bu tüm kurulum adımlarını yapar)
3. Kurulum tamamlandıktan sonra `start-dev-server.bat` dosyasına çift tıklayın (development server'ı başlatır)

## Notlar

- `.env` dosyası `.gitignore` içinde olduğu için Git'e commit edilmez
- `NEXTAUTH_SECRET` değerini production'da mutlaka değiştirin
- Veritabanı dosyası `prisma/dev.db` konumunda oluşturulur
