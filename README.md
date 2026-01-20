# OrderLab - Sipariş Yönetim Sistemi

Modern sipariş yönetim sistemi - Next.js, PostgreSQL, Prisma ile geliştirilmiştir.

## 🚀 Hızlı Başlangıç

### Yerel Geliştirme

1. **Bağımlılıkları yükleyin**
   ```bash
   npm install
   ```

2. **Environment variables ayarlayın**
   `.env` dosyası oluşturun:
   ```env
   DATABASE_URL="postgres://..."
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-secret-key"
   NODE_ENV="development"
   ```

3. **Veritabanı schema'sını uygulayın**
   ```bash
   npx prisma db push
   ```

4. **Development server'ı başlatın**
   ```bash
   npm run dev
   ```

## 📦 Vercel Deployment

Detaylı deployment rehberi için: [VERCEL-DEPLOYMENT.md](./VERCEL-DEPLOYMENT.md)

### Hızlı Kurulum

1. **GitHub'a push edin**
   ```bash
   git add .
   git commit -m "Initial commit"
   git push origin main
   ```

2. **Vercel'de proje oluşturun**
   - [Vercel Dashboard](https://vercel.com/dashboard)
   - "Add New Project" → GitHub repository'nizi seçin
   - Root Directory: `app` (eğer proje `app` klasöründeyse)

3. **Environment Variables ekleyin**
   Vercel Dashboard > Settings > Environment Variables:
   - `DATABASE_URL`
   - `POSTGRES_URL`
   - `PRISMA_DATABASE_URL`
   - `NEXTAUTH_URL`
   - `NEXTAUTH_SECRET`
   - `NODE_ENV`

4. **Deploy edin**
   - "Deploy" butonuna tıklayın
   - İlk deployment'ta schema otomatik uygulanacak

## 🛠️ Teknolojiler

- **Framework**: Next.js 14
- **Database**: PostgreSQL (Prisma ORM)
- **Authentication**: NextAuth.js
- **UI**: React, Tailwind CSS, Radix UI
- **Deployment**: Vercel

## 📚 Scripts

- `npm run dev` - Development server
- `npm run build` - Production build
- `npm run start` - Production server
- `npm run vercel-build` - Vercel build (schema push dahil)
- `npm run seed` - Seed verileri yükle
- `npm run test:postgres` - PostgreSQL bağlantı testi

## 📖 Dokümantasyon

- [Vercel Deployment Rehberi](./VERCEL-DEPLOYMENT.md)
- [PostgreSQL Migration Rehberi](./POSTGRESQL-MIGRATION.md)
- [Vercel Setup Checklist](./VERCEL-SETUP-CHECKLIST.md)

## 🔧 Sorun Giderme

### Build Hatası: DATABASE_URL bulunamadı
- Vercel Dashboard'da environment variables'ların eklendiğini kontrol edin
- Her environment için (Production, Preview, Development) ayrı ayrı ekleyin

### Schema Uygulama Hatası
- İlk deployment'ta normal olabilir
- Build devam edecek, sorun değil

## 📝 Lisans

Private project
