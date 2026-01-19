# PostgreSQL Migration Rehberi

Bu rehber, projeyi SQLite'tan PostgreSQL'e geçirmek için gerekli adımları içerir.

## Hızlı Başlangıç

### Windows'ta:

1. `setup-postgresql.bat` dosyasına çift tıklayın
2. Script tüm adımları otomatik olarak yapacak

### Manuel Adımlar:

#### 1. .env Dosyasını Oluşturun/Güncelleyin

`app` klasöründe `.env` dosyası oluşturun veya mevcut `.env` dosyasını güncelleyin:

```env
DATABASE_URL="postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require"
POSTGRES_URL="postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require"
PRISMA_DATABASE_URL="prisma+postgres://accelerate.prisma-data.net/?api_key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqd3RfaWQiOjEsInNlY3VyZV9rZXkiOiJza19pemtNaHUyc2VJd0hoeHBTYmgwZFkiLCJhcGlfa2V5IjoiMDFLRkFIUk4yWUZUN0NTVkZIV0I4VzlaWDkiLCJ0ZW5hbnRfaWQiOiI3NjI4OTEzODg0NGVmZGQ1NjUzYTUyZDQzZDUwNDA0ZjUwNWFlMWFkOGU0ODg5ZjdiOTVlYWZiNjIxMDQxMzdmIiwiaW50ZXJuYWxfc2VjcmV0IjoiZWQ4N2E1ZWUtNWE4OS00M2Y4LWJjZTUtMzJmZjkxMTJhZDZlIn0.pnJ4CPCCZr1Kj4nYiTDB017Sb1w6GY2M2DDKxbB4Jac"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-change-this-in-production"
NODE_ENV="development"
```

#### 2. Paketleri Yükleyin

```bash
npm install
```

#### 3. Prisma Client'ı Oluşturun

```bash
npx prisma generate
```

#### 4. Veritabanı Schema'sını Uygulayın

**Seçenek A: Direkt Push (Önerilen - Hızlı)**
```bash
npx prisma db push
```

**Seçenek B: Migration Oluştur (Production için önerilen)**
```bash
npx prisma migrate dev --name init_postgresql
```

#### 5. (Opsiyonel) Seed Verilerini Yükleyin

```bash
npm run seed
```

#### 6. (Opsiyonel) Mevcut SQLite Verilerini Migrate Edin

Eğer SQLite veritabanınızda (`prisma/dev.db`) önemli veriler varsa:

```bash
npm run migrate:sqlite-to-postgres
```

Bu script:
- SQLite'tan tüm tabloları okur
- PostgreSQL'e yazar
- Foreign key bağımlılıklarını dikkate alır
- Her tablo için kayıt sayısını doğrular

## Vercel Deployment

Vercel'de deployment yapmadan önce:

1. Vercel Dashboard'a gidin
2. Project Settings > Environment Variables bölümüne gidin
3. Şu environment variable'ları ekleyin:
   - `DATABASE_URL`
   - `POSTGRES_URL`
   - `PRISMA_DATABASE_URL`
   - `NEXTAUTH_URL`
   - `NEXTAUTH_SECRET`

4. Production ve Preview environment'lar için ayrı ayrı ayarlayın

5. Deployment sonrası migration çalıştırın:
   ```bash
   npx prisma migrate deploy
   ```

## Önemli Notlar

1. **Backup**: Geçişten önce SQLite veritabanınızı (`prisma/dev.db`) mutlaka yedekleyin
2. **Veri Kaybı**: Migration script ile veriler taşınır, ancak önce yedek alın
3. **Production**: Production'da migration yaparken kısa bir downtime olabilir
4. **Connection Pooling**: Vercel PostgreSQL connection pooling kullanılabilir (Prisma Accelerate ile)

## Sorun Giderme

### Prisma Client Bulunamıyor

```bash
npx prisma generate
```

### Schema Uygulanamıyor

```bash
npx prisma db push --force-reset
```

⚠️ **DİKKAT**: Bu komut tüm verileri siler!

### Migration Hataları

```bash
npx prisma migrate reset
npx prisma migrate dev
```

## Test

Migration sonrası uygulamayı test edin:

```bash
npm run dev
```

Tarayıcıda `http://localhost:3000` adresine gidin ve uygulamanın çalıştığını kontrol edin.
