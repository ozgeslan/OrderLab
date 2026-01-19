-- Mevcut ürünlere seasonId eklemek için migration script
-- Bu script mevcut ürünleri ilk aktif sezona atar

-- 1. Önce seasonId kolonunu nullable olarak ekle
ALTER TABLE "products" ADD COLUMN "seasonId" TEXT;

-- 2. İlk aktif sezonu bul ve mevcut ürünlere ata
UPDATE "products" 
SET "seasonId" = (
    SELECT "id" FROM "seasons" 
    WHERE "status" = 'Aktif' 
    ORDER BY "createdAt" DESC 
    LIMIT 1
)
WHERE "seasonId" IS NULL;

-- 3. Eğer aktif sezon yoksa, herhangi bir sezonu ata
UPDATE "products" 
SET "seasonId" = (
    SELECT "id" FROM "seasons" 
    ORDER BY "createdAt" DESC 
    LIMIT 1
)
WHERE "seasonId" IS NULL;

-- 4. seasonId kolonunu NOT NULL yap (eğer sezon varsa)
-- Not: SQLite'da bu işlem için tablo yeniden oluşturulması gerekebilir

-- 5. Unique constraint'i kaldır ve yenisini ekle
-- Not: Prisma bu işlemi otomatik yapacak

-- 6. Index ekle
CREATE INDEX IF NOT EXISTS "products_seasonId_idx" ON "products"("seasonId");
