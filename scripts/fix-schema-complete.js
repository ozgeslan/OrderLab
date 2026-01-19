const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../prisma/schema.prisma');
let schema = fs.readFileSync(schemaPath, 'utf8');

// 1. FeatureDictionary ekle (SizeMapping'den sonra)
schema = schema.replace(
  /(@@map\("size_mappings"\)\n\})/,
  `$1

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
}`
);

// 2. Product modelini tamamen değiştir
const newProductModel = `// Ürün modeli
model Product {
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
  newProductModel
);

// 3. Season modeline productPrices ve productSegments ekle
schema = schema.replace(
  /(productRanges\s+ProductRange\[\]\n\s+@@map\("seasons"\))/,
  `productRanges     ProductRange[]
  productPrices     ProductPrice[]
  productSegments   ProductSegment[]

  @@map("seasons")`
);

// 4. Segment modeline relation'ları ekle
schema = schema.replace(
  /(status\s+String\s+@default\("Aktif"\)\n\s+createdAt\s+DateTime\s+@default\(now\(\)\)\n\s+updatedAt\s+DateTime\s+@updatedAt\n\s+@@map\("segments"\))/,
  `status          String            @default("Aktif")
  createdAt       DateTime          @default(now())
  updatedAt       DateTime          @updatedAt
  customerSegments CustomerSegment[]
  productSegments ProductSegment[]

  @@map("segments")`
);

// 5. Customer modeline customerSegments ekle
schema = schema.replace(
  /(userCustomers\s+UserCustomer\[\]\n\s+@@unique)/,
  `userCustomers    UserCustomer[]
  customerSegments CustomerSegment[]

  @@unique`
);

// 6. CustomerSegment ve ProductSegment modellerini ekle (UserCustomer'dan sonra)
const segmentModels = `
// Cari-Segment ilişkisi (Many-to-Many)
model CustomerSegment {
  id         String   @id @default(cuid())
  customerId String
  customer   Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)
  segmentId  String
  segment    Segment  @relation(fields: [segmentId], references: [id], onDelete: Cascade)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@unique([customerId, segmentId])
  @@map("customer_segments")
}

// Ürün-Segment-Sezon ilişkisi (Many-to-Many)
model ProductSegment {
  id        String   @id @default(cuid())
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  segmentId String
  segment   Segment  @relation(fields: [segmentId], references: [id], onDelete: Cascade)
  seasonId  String
  season    Season   @relation(fields: [seasonId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([productId, segmentId, seasonId])
  @@index([productId, seasonId])
  @@map("product_segments")
}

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
  /(@@map\("user_customers"\)\n\})\n\n\/\/ Giriş ekranı arka plan görseli/,
  `$1}\n${segmentModels}\n\n// Giriş ekranı arka plan görseli`
);

fs.writeFileSync(schemaPath, schema, 'utf8');
console.log('Schema updated successfully!');
