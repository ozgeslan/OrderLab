# Vercel Deployment Rehberi

Bu rehber, projeyi Vercel'de ayağa kaldırmak için gerekli adımları içerir.

## Ön Hazırlık

### 1. GitHub Repository

Projenizi GitHub'a push edin (eğer henüz yapmadıysanız):

```bash
git add .
git commit -m "PostgreSQL migration completed"
git push origin main
```

### 2. Vercel Hesabı

1. [Vercel](https://vercel.com) hesabı oluşturun veya giriş yapın
2. GitHub hesabınızı Vercel'e bağlayın

## Vercel'de Proje Oluşturma

### Adım 1: Yeni Proje

1. Vercel Dashboard'a gidin
2. "Add New..." > "Project" seçin
3. GitHub repository'nizi seçin
4. Proje ayarlarını yapılandırın:
   - **Framework Preset**: Next.js
   - **Root Directory**: `app` (eğer proje `app` klasöründeyse)
   - **Build Command**: `npm run vercel-build` (otomatik algılanır)
   - **Output Directory**: `.next` (otomatik algılanır)
   - **Install Command**: `npm install` (otomatik algılanır)

### Adım 2: Environment Variables

Vercel Dashboard'da **Settings > Environment Variables** bölümüne gidin ve şu değişkenleri ekleyin:

#### Production Environment:

```
DATABASE_URL=postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require
POSTGRES_URL=postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require
PRISMA_DATABASE_URL=prisma+postgres://accelerate.prisma-data.net/?api_key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqd3RfaWQiOjEsInNlY3VyZV9rZXkiOiJza19pemtNaHUyc2VJd0hoeHBTYmgwZFkiLCJhcGlfa2V5IjoiMDFLRkFIUk4yWUZUN0NTVkZIV0I4VzlaWDkiLCJ0ZW5hbnRfaWQiOiI3NjI4OTEzODg0NGVmZGQ1NjUzYTUyZDQzZDUwNDA0ZjUwNWFlMWFkOGU0ODg5ZjdiOTVlYWZiNjIxMDQxMzdmIiwiaW50ZXJuYWxfc2VjcmV0IjoiZWQ4N2E1ZWUtNWE4OS00M2Y4LWJjZTUtMzJmZjkxMTJhZDZlIn0.pnJ4CPCCZr1Kj4nYiTDB017Sb1w6GY2M2DDKxbB4Jac
NEXTAUTH_URL=https://your-project-name.vercel.app
NEXTAUTH_SECRET=your-production-secret-key-change-this
NODE_ENV=production
```

#### Preview Environment:

Aynı değişkenleri Preview için de ekleyin (NEXTAUTH_URL hariç, o otomatik ayarlanır).

#### Development Environment:

Development için de ekleyin (NEXTAUTH_URL hariç).

**Önemli Notlar:**
- `NEXTAUTH_URL`: Production için gerçek domain'inizi kullanın
- `NEXTAUTH_SECRET`: Güçlü bir secret key oluşturun (örnek: `openssl rand -base64 32`)
- Her environment için ayrı ayrı ekleyin

### Adım 3: Build Settings

**Settings > General > Build & Development Settings** bölümünde:

- **Build Command**: `npm run vercel-build`
- **Output Directory**: `.next` (Next.js otomatik algılar)
- **Install Command**: `npm install`
- **Development Command**: `npm run dev`

### Adım 4: Deploy

1. "Deploy" butonuna tıklayın
2. Vercel projeyi build edecek ve deploy edecek
3. İlk deployment sırasında Prisma migration'ları otomatik çalışacak

## Deployment Sonrası Kontroller

### 1. Migration Kontrolü

Deployment loglarında şu mesajları görmelisiniz:
- ✅ `Prisma schema loaded from prisma/schema.prisma`
- ✅ `Environment variables loaded from .env`
- ✅ `Running migration deploy`
- ✅ `All migrations have been successfully applied`

### 2. Veritabanı Kontrolü

Vercel deployment sonrası, PostgreSQL veritabanınızda tabloların oluşturulduğunu kontrol edin:

```bash
# Vercel CLI ile bağlanıp kontrol edebilirsiniz
npx vercel env pull
```

### 3. Uygulama Testi

1. Vercel'den size verilen URL'ye gidin
2. Uygulamanın açıldığını kontrol edin
3. Login sayfasını test edin
4. Veritabanı bağlantısını test edin

## Sorun Giderme

### Build Hatası: Prisma Client Bulunamıyor

**Çözüm**: `package.json`'da `postinstall` script'i zaten `prisma generate` yapıyor. Eğer hata alırsanız:

1. Vercel Dashboard > Settings > Build & Development Settings
2. Build Command'ı kontrol edin: `npm run vercel-build`

### Migration Hatası

**Çözüm**: İlk deployment'ta migration çalışmazsa:

1. Vercel Dashboard > Deployments
2. Son deployment'ı seçin
3. "Redeploy" butonuna tıklayın

Veya manuel olarak:

```bash
# Vercel CLI ile
npx vercel --prod
```

### Environment Variables Hatası

**Çözüm**: 
1. Vercel Dashboard > Settings > Environment Variables
2. Tüm değişkenlerin doğru eklendiğini kontrol edin
3. Her environment için ayrı ayrı eklendiğinden emin olun
4. Değişiklik sonrası "Redeploy" yapın

### Database Connection Hatası

**Çözüm**:
1. `DATABASE_URL` doğru mu kontrol edin
2. PostgreSQL veritabanı erişilebilir mi kontrol edin
3. SSL mode `require` olmalı (Vercel için)

## Production Checklist

- [ ] GitHub repository'ye push edildi
- [ ] Vercel projesi oluşturuldu
- [ ] Environment variables eklendi (Production, Preview, Development)
- [ ] `NEXTAUTH_URL` production domain'e ayarlandı
- [ ] `NEXTAUTH_SECRET` güçlü bir key ile değiştirildi
- [ ] İlk deployment başarılı
- [ ] Migration'lar çalıştı
- [ ] Uygulama test edildi
- [ ] Custom domain ayarlandı (opsiyonel)

## Vercel CLI ile Deployment

Alternatif olarak Vercel CLI kullanabilirsiniz:

```bash
# Vercel CLI yükle
npm i -g vercel

# Login
vercel login

# Proje dizinine git
cd app

# Deploy
vercel

# Production'a deploy
vercel --prod
```

## Önemli Notlar

1. **Prisma Accelerate**: `PRISMA_DATABASE_URL` kullanıyorsanız, Prisma Accelerate aktif olacak (connection pooling)
2. **Migration'lar**: Her deployment'ta `prisma migrate deploy` çalışacak
3. **Environment Variables**: Production ve Preview için farklı değerler kullanabilirsiniz
4. **Custom Domain**: Vercel'de custom domain ekleyebilirsiniz

## Destek

Sorun yaşarsanız:
1. Vercel Dashboard > Deployments > Son deployment'ın loglarını kontrol edin
2. Vercel Support'a başvurun
3. Prisma documentation'ı kontrol edin
