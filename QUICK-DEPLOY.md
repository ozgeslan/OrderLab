# 🚀 Hızlı Deployment Rehberi

## Adım 1: GitHub'a Push

### Yöntem 1: Otomatik Script (Önerilen)
`DEPLOY-NOW.bat` dosyasına çift tıklayın. Bu script:
- Git repository'yi kontrol eder
- Tüm değişiklikleri ekler
- Commit yapar
- GitHub'a push eder

### Yöntem 2: Manuel Push
```powershell
cd "C:\Users\ozge.aslan\OneDrive - OLKA Spor Malzemeleri Tic. A.Ş\Masaüstü\OrderLabÖZBETCAN\app\app"
git add .
git commit -m "Vercel deployment ready"
git push -u origin main
```

## Adım 2: Vercel Environment Variables

Vercel Dashboard → Settings → Environment Variables

Aşağıdaki değişkenleri **her environment için** (Production, Preview, Development) ekleyin:

### 1. DATABASE_URL (ZORUNLU)
```
postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require
```

### 2. POSTGRES_URL (OPSİYONEL)
```
postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require
```

### 3. PRISMA_DATABASE_URL (OPSİYONEL)
```
prisma+postgres://accelerate.prisma-data.net/?api_key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqd3RfaWQiOjEsInNlY3VyZV9rZXkiOiJza19pemtNaHUyc2VJd0hoeHBTYmgwZFkiLCJhcGlfa2V5IjoiMDFLRkFIUk4yWUZUN0NTVkZIV0I4VzlaWDkiLCJ0ZW5hbnRfaWQiOiI3NjI4OTEzODg0NGVmZGQ1NjUzYTUyZDQzZDUwNDA0ZjUwNWFlMWFkOGU0ODg5ZjdiOTVlYWZiNjIxMDQxMzdmIiwiaW50ZXJuYWxfc2VjcmV0IjoiZWQ4N2E1ZWUtNWE4OS00M2Y4LWJjZTUtMzJmZjkxMTJhZDZlIn0.pnJ4CPCCZr1Kj4nYiTDB017Sb1w6GY2M2DDKxbB4Jac
```

### 4. NEXTAUTH_URL (ZORUNLU)
- **Production**: `https://your-project-name.vercel.app` (Vercel'in verdiği URL)
- **Preview**: Otomatik (genellikle gerekmez)
- **Development**: `http://localhost:3000`

### 5. NEXTAUTH_SECRET (ZORUNLU)
Güçlü bir secret key oluşturun:
```bash
openssl rand -base64 32
```
Veya: https://generate-secret.vercel.app/32

### 6. NODE_ENV (OPSİYONEL)
```
production
```

**ÖNEMLİ**: Her değişkeni eklerken:
- ✅ **Production** checkbox'ını işaretleyin
- ✅ **Preview** checkbox'ını işaretleyin
- ✅ **Development** checkbox'ını işaretleyin (opsiyonel)

## Adım 3: Deploy

1. Vercel Dashboard → Deployments
2. "Redeploy" butonuna tıklayın
3. "Use existing Build Cache" seçeneğini **KAPATIN** (ilk sefer için)
4. Build loglarını takip edin

## ✅ Başarı Kontrolü

Build loglarında şunu görmelisiniz:
```
🎉 DEPLOYMENT HAZIR!
✅ Tüm adımlar başarıyla tamamlandı:
   ✓ Prisma Client oluşturuldu
   ✓ Schema uygulandı (veya zaten güncel)
   ✓ Next.js build tamamlandı
```

## ❌ Hata Durumunda

Build hatası alırsanız:
1. Build loglarını kontrol edin
2. Hata mesajını bana gönderin
3. Environment variables'ların doğru eklendiğini kontrol edin

## 📚 Detaylı Rehberler

- `VERCEL-DEPLOYMENT.md` - Detaylı deployment rehberi
- `VERCEL-SETUP-CHECKLIST.md` - Adım adım checklist
- `README.md` - Genel proje dokümantasyonu
