const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../prisma/schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

// 1. FeatureDictionary ekle (SizeMapping'den sonra)
const featureDictionaryModel = `
// Feature Dictionary modeli (Ürün özellikleri sözlüğü)
model FeatureDictionary {
  id          String   @id @default(cuid())
  name        String   // PACE, DISTANCE, SURFACE, RUNNER
  attribute   String   // Dropdown değeri
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@unique([name, attribute])
  @@index([name])
  @@map("feature_dictionary")
}
`;

schema = schema.replace(
  /(@@map\("size_mappings"\)\n\})/,
  `$1${featureDictionaryModel}`
);

// 2. Product modelini güncelle
const productModelNew = `model Product {
  id                    String         @id @default(cuid())
  code                  String         @unique
  brand                 String?
  styleCode             String?
  colorCode             String?
  colorDescription      String?
  name                  String
  modelName             String?
  collectionName        String?
  description           String?
  productGroup          String?
  gender                String?
  division              String?
  subCategory           String?
  productTypeL1         String?
  productTypeL2         String?
  productTypeL3         String?
  fitType               String?
  sub1                  String?
  sub2                  String?
  waterproofing         String?
  heelHeight            String?
  carbonPlate           String?
  pronationType         String?
  cushioning            String?
  pace                  String?        // Feature Dictionary Attribute
  distance              String?        // Feature Dictionary Attribute
  surface               String?        // Feature Dictionary Attribute
  runner                String?        // Feature Dictionary Attribute
  wtw                   String?
  drop                  String?
  recommendedAssortment String?        // Önerilen Asorti
  status                String         @default("Aktif") // 0: Pasif, 1: Aktif
  marketingLevel        String?        // "X" veya boş
  statusChangeReason    String?        // Statü pasif yapılırken neden
  imageUrl              String?        // Product code ile eşleşen görsel path
  createdAt             DateTime       @default(now())
  updatedAt             DateTime       @updatedAt
  productRanges         ProductRange[]
  bannerProducts        BannerProduct[]
  productSegments       ProductSegment[]
  productPrices         ProductPrice[]

  @@map("products")
}`;

schema = schema.replace(
  /\/\/ Ürün modeli\nmodel Product \{[\s\S]*?@@map\("products"\)\n\}/,
  `// Ürün modeli\n${productModelNew}`
);

// 3. Season modeline productPrices ekle
schema = schema.replace(
  /(productRanges\s+ProductRange\[\]\n\s+productSegments\s+ProductSegment\[\])/,
  'productRanges     ProductRange[]\n  productPrices     ProductPrice[]\n  productSegments   ProductSegment[]'
);

// 4. Customer modeline customerSegments ekle
schema = schema.replace(
  /(userCustomers\s+UserCustomer\[\]\n\s+@@unique)/,
  'userCustomers    UserCustomer[]\n  customerSegments CustomerSegment[]\n\n  @@unique'
);

// 5. ProductPrice modeli ekle (ProductSegment'ten sonra)
const productPriceModel = `
// Ürün Fiyat modeli (Sezon bazlı)
model ProductPrice {
  id        String   @id @default(cuid())
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  seasonId  String
  season    Season   @relation(fields: [seasonId], references: [id], onDelete: Cascade)
  currency  String   // "Dolar", "Euro", "Sterlin", "PSF TRY"
  price     Decimal
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([productId, seasonId, currency])
  @@index([productId, seasonId])
  @@map("product_prices")
}
`;

schema = schema.replace(
  /(@@map\("product_segments"\)\n\})\n\n\/\/ Giriş ekranı arka plan görseli/,
  `$1}\n${productPriceModel}\n\n// Giriş ekranı arka plan görseli`
);

fs.writeFileSync(schemaPath, schema, 'utf8');
console.log('Schema updated successfully!');
