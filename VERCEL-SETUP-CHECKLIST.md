# Vercel Deployment Checklist

## ⚠️ ÖNEMLİ: Environment Variables Kontrolü

Build hatası alıyorsanız, Vercel Dashboard'da şu environment variables'ların eklendiğinden emin olun:

### Vercel Dashboard > Settings > Environment Variables

Aşağıdaki değişkenleri **her environment için** (Production, Preview, Development) ekleyin:

#### 1. DATABASE_URL (ZORUNLU)
```
postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require
```

#### 2. POSTGRES_URL (OPSİYONEL - Fallback için)
```
postgres://76289138844efdd5653a52d43d50404f505ae1ad8e4889f7b95eafb62104137f:sk_izkMhu2seIwHhxpSbh0dY@db.prisma.io:5432/postgres?sslmode=require
```

#### 3. PRISMA_DATABASE_URL (OPSİYONEL - Prisma Accelerate için)
```
prisma+postgres://accelerate.prisma-data.net/?api_key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqd3RfaWQiOjEsInNlY3VyZV9rZXkiOiJza19pemtNaHUyc2VJd0hoeHBTYmgwZFkiLCJhcGlfa2V5IjoiMDFLRkFIUk4yWUZUN0NTVkZIV0I4VzlaWDkiLCJ0ZW5hbnRfaWQiOiI3NjI4OTEzODg0NGVmZGQ1NjUzYTUyZDQzZDUwNDA0ZjUwNWFlMWFkOGU0ODg5ZjdiOTVlYWZiNjIxMDQxMzdmIiwiaW50ZXJuYWxfc2VjcmV0IjoiZWQ4N2E1ZWUtNWE4OS00M2Y4LWJjZTUtMzJmZjkxMTJhZDZlIn0.pnJ4CPCCZr1Kj4nYiTDB017Sb1w6GY2M2DDKxbB4Jac
```

#### 4. NEXTAUTH_URL (ZORUNLU)
- **Production**: `https://your-project-name.vercel.app` (Vercel'in verdiği URL)
- **Preview**: Otomatik ayarlanır (genellikle gerekmez)
- **Development**: `http://localhost:3000`

#### 5. NEXTAUTH_SECRET (ZORUNLU)
Güçlü bir secret key oluşturun:
```bash
# Terminal'de çalıştırın:
openssl rand -base64 32
```
Veya online bir generator kullanın: https://generate-secret.vercel.app/32

#### 6. NODE_ENV (OPSİYONEL)
```
production
```

## Adım Adım Kurulum

### 1. Vercel Dashboard'a Gidin
https://vercel.com/dashboard

### 2. Projenizi Seçin veya Yeni Proje Oluşturun

### 3. Settings > Environment Variables

### 4. Her Değişkeni Ekleyin

**ÖNEMLİ**: Her değişkeni eklerken:
- ✅ **Production** checkbox'ını işaretleyin
- ✅ **Preview** checkbox'ını işaretleyin  
- ✅ **Development** checkbox'ını işaretleyin (opsiyonel)

### 5. Save Butonuna Tıklayın

### 6. Redeploy Yapın

1. Deployments sekmesine gidin
2. Son deployment'ı seçin
3. "Redeploy" butonuna tıklayın
4. "Use existing Build Cache" seçeneğini kapatın (ilk sefer için)

## Hata Kontrolü

### Hata: "Environment variable not found: DATABASE_URL"

**Çözüm:**
1. Vercel Dashboard > Settings > Environment Variables
2. `DATABASE_URL` değişkeninin eklendiğini kontrol edin
3. **Production**, **Preview**, ve **Development** için işaretlendiğinden emin olun
4. Değerin doğru olduğunu kontrol edin
5. "Save" butonuna tıklayın
6. Redeploy yapın

### Hata: "Prisma schema validation"

**Çözüm:**
- Environment variables'ların doğru eklendiğinden emin olun
- `DATABASE_URL` formatının doğru olduğunu kontrol edin
- Redeploy yapın

### Hata: "Schema push failed"

**Çözüm:**
- Bu normal olabilir (schema zaten güncel)
- Build devam edecek, sorun değil
- Eğer build durursa, Vercel support'a başvurun

## Test

Deployment başarılı olduktan sonra:

1. Vercel'den verilen URL'ye gidin
2. Uygulamanın açıldığını kontrol edin
3. Login sayfasını test edin
4. Veritabanı bağlantısını test edin

## Destek

Sorun devam ederse:
1. Vercel Dashboard > Deployments > Son deployment'ın loglarını kontrol edin
2. Hata mesajını kopyalayın
3. Vercel Support'a başvurun veya GitHub Issues'a yazın
