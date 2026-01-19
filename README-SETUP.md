# Proje Kurulum Talimatları

## Sorun
`package.json` dosyası `app` klasörünün içinde bulunuyor. Terminal'de doğru dizine geçmeniz gerekiyor.

## Çözüm

### Adım 1: Doğru Dizine Geçin

Terminal'de şu komutu çalıştırın:

```powershell
cd app
```

Veya Windows Explorer'da:
1. `C:\Users\ozge.aslan\OneDrive - OLKA Spor Malzemeleri Tic. A.Ş\Masaüstü\OrderLabÖZBETCAN\app\app` klasörüne gidin
2. Bu klasörde sağ tıklayıp "Open in Terminal" veya "PowerShell'i burada aç" seçeneğini seçin

### Adım 2: package.json'ı Kontrol Edin

```powershell
dir package.json
```

Bu komut `package.json` dosyasını göstermeli.

### Adım 3: Bağımlılıkları Yükleyin

```powershell
npm install
```

### Adım 4: Prisma Client Oluşturun

```powershell
npx prisma generate
```

### Adım 5: Veritabanı Migrationları

```powershell
npx prisma migrate deploy
```

Eğer bu başarısız olursa:

```powershell
npx prisma db push
```

### Adım 6: Development Server'ı Başlatın

```powershell
npm run dev
```

## Alternatif: Batch Script Kullanımı

`run-setup.bat` dosyasını `app` klasörü içinde çalıştırın. Bu script tüm adımları otomatik olarak yapar.
