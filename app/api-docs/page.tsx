"use client"

import dynamic from "next/dynamic"

// SwaggerUI'ı dynamic import ile yükle (SSR sorunlarını önlemek için)
const SwaggerUI = dynamic(() => import("swagger-ui-react"), {
  ssr: false,
  loading: () => <div className="p-8 text-center">Yükleniyor...</div>,
})

const apiDocs = {
  openapi: "3.0.0",
  info: {
    title: "OrderLab API Documentation",
    version: "1.0.0",
    description: "Toptan Satış Portalı API Dokümantasyonu",
  },
  servers: [
    {
      url: "http://localhost:3000",
      description: "Development Server",
    },
  ],
  tags: [
    {
      name: "Asorti Yönetimi",
      description: "Asorti tanımlama ve yönetim işlemleri",
    },
    {
      name: "Beden Eşleştirme",
      description: "US ve EU beden eşleştirme işlemleri",
    },
    {
      name: "Segment Yönetimi",
      description: "Segment tanımlama ve yönetim işlemleri",
    },
    {
      name: "Aralık Yönetimi",
      description: "Aralık tanımlama ve yönetim işlemleri",
    },
    {
      name: "Ürün-Aralık Dağılım",
      description: "Ürün-aralık dağılım yönetimi",
    },
    {
      name: "Ürün Yönetimi",
      description: "Ürün listeleme ve arama",
    },
    {
      name: "Sezon Yönetimi",
      description: "Sezon listeleme",
    },
    {
      name: "Kimlik Doğrulama",
      description: "Kullanıcı kimlik doğrulama işlemleri",
    },
  ],
  paths: {
    "/api/assortments": {
      get: {
        tags: ["Asorti Yönetimi"],
        summary: "Asorti listesini getir",
        description: "Tüm asortileri listeler. Filtreleme yapılabilir.",
        parameters: [
          {
            name: "status",
            in: "query",
            description: "Asorti statüsü (Aktif/Pasif)",
            schema: {
              type: "string",
              enum: ["Aktif", "Pasif"],
            },
          },
        ],
        responses: {
          "200": {
            description: "Başarılı",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Assortment",
                  },
                },
              },
            },
          },
          "401": {
            description: "Yetkisiz erişim",
          },
        },
      },
      post: {
        tags: ["Asorti Yönetimi"],
        summary: "Yeni asorti oluştur",
        description: "Yeni bir asorti kodu ve beden dağılımı oluşturur.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateAssortment",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Asorti başarıyla oluşturuldu",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Assortment",
                },
              },
            },
          },
          "400": {
            description: "Geçersiz istek",
          },
          "401": {
            description: "Yetkisiz erişim",
          },
        },
      },
    },
    "/api/assortments/{id}": {
      get: {
        tags: ["Asorti Yönetimi"],
        summary: "Asorti detayını getir",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "Başarılı",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Assortment",
                },
              },
            },
          },
          "404": {
            description: "Asorti bulunamadı",
          },
        },
      },
      put: {
        tags: ["Asorti Yönetimi"],
        summary: "Asorti güncelle",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/UpdateAssortment",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Asorti başarıyla güncellendi",
          },
        },
      },
      delete: {
        tags: ["Asorti Yönetimi"],
        summary: "Asorti sil",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
          },
        ],
        responses: {
          "200": {
            description: "Asorti başarıyla silindi",
          },
        },
      },
    },
    "/api/assortments/bulk": {
      post: {
        tags: ["Asorti Yönetimi"],
        summary: "Toplu asorti girişi",
        description: "Excel dosyası ile toplu asorti girişi yapar.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  file: {
                    type: "string",
                    format: "binary",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Toplu giriş başarılı",
          },
          "400": {
            description: "Validasyon hataları",
          },
        },
      },
    },
    "/api/assortments/size-mapping": {
      post: {
        tags: ["Beden Eşleştirme"],
        summary: "Beden eşleştirme dosyası yükle",
        description: "Gender bazında US ve EU beden eşleştirmelerini yükler.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  file: {
                    type: "string",
                    format: "binary",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Beden eşleştirmeleri başarıyla yüklendi",
          },
        },
      },
      get: {
        tags: ["Beden Eşleştirme"],
        summary: "Beden eşleştirme listesini getir",
        responses: {
          "200": {
            description: "Başarılı",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/SizeMapping",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/assortments/size-mapping/template": {
      get: {
        tags: ["Beden Eşleştirme"],
        summary: "Beden eşleştirme şablonunu indir",
        description: "Excel formatında şablon dosyası indirir.",
        responses: {
          "200": {
            description: "Excel dosyası",
            content: {
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {},
            },
          },
        },
      },
    },
    "/api/assortments/export": {
      get: {
        tags: ["Asorti Yönetimi"],
        summary: "Asorti listesini dışa aktar",
        description: "Excel veya PDF formatında asorti listesini indirir.",
        parameters: [
          {
            name: "format",
            in: "query",
            required: true,
            schema: {
              type: "string",
              enum: ["excel", "pdf"],
            },
          },
          {
            name: "ids",
            in: "query",
            description: "Virgülle ayrılmış asorti ID'leri",
            schema: {
              type: "string",
            },
          },
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["Aktif", "Pasif"],
            },
          },
        ],
        responses: {
          "200": {
            description: "Dosya indirildi",
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Assortment: {
        type: "object",
        properties: {
          id: {
            type: "string",
          },
          code: {
            type: "string",
            description: "Asorti kodu (max 20 karakter)",
          },
          status: {
            type: "string",
            enum: ["Aktif", "Pasif"],
          },
          items: {
            type: "array",
            items: {
              $ref: "#/components/schemas/AssortmentItem",
            },
          },
          createdAt: {
            type: "string",
            format: "date-time",
          },
          updatedAt: {
            type: "string",
            format: "date-time",
          },
        },
      },
      AssortmentItem: {
        type: "object",
        properties: {
          id: {
            type: "string",
          },
          sizeUS: {
            type: "string",
            description: "US beden kodu",
          },
          quantity: {
            type: "integer",
            description: "Miktar",
            minimum: 1,
          },
        },
      },
      CreateAssortment: {
        type: "object",
        required: ["code", "items"],
        properties: {
          code: {
            type: "string",
            maxLength: 20,
            description: "Asorti kodu",
          },
          status: {
            type: "string",
            enum: ["Aktif", "Pasif"],
            default: "Aktif",
          },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                sizeUS: {
                  type: "string",
                },
                quantity: {
                  type: "integer",
                  minimum: 1,
                },
              },
            },
          },
        },
      },
      UpdateAssortment: {
        type: "object",
        properties: {
          status: {
            type: "string",
            enum: ["Aktif", "Pasif"],
          },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                sizeUS: {
                  type: "string",
                },
                quantity: {
                  type: "integer",
                  minimum: 1,
                },
              },
            },
          },
        },
      },
      SizeMapping: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description: "Beden eşleştirme ID",
          },
          gender: {
            type: "string",
            enum: ["Erkek", "Kadın", "Unisex", "Kids"],
          },
          sizeUS: {
            type: "string",
            description: "US beden kodu",
          },
          sizeEU: {
            type: "string",
            description: "EU beden kodu",
          },
        },
      },
      Segment: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string", description: "Segment adı (max 10 karakter)" },
          description: { type: "string", description: "Açıklama (max 100 karakter)" },
          status: { type: "string", enum: ["Aktif", "Pasif"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CreateSegment: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", maxLength: 10 },
          description: { type: "string", maxLength: 100 },
          status: { type: "string", enum: ["Aktif", "Pasif"], default: "Aktif" },
        },
      },
      UpdateSegment: {
        type: "object",
        properties: {
          name: { type: "string", maxLength: 10 },
          description: { type: "string", maxLength: 100 },
          status: { type: "string", enum: ["Aktif", "Pasif"] },
        },
      },
      Range: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string", description: "Aralık adı (max 10 karakter)" },
          description: { type: "string", description: "Açıklama (max 100 karakter)" },
          status: { type: "string", enum: ["Aktif", "Pasif"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CreateRange: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", maxLength: 10 },
          description: { type: "string", maxLength: 100 },
          status: { type: "string", enum: ["Aktif", "Pasif"], default: "Aktif" },
        },
      },
      UpdateRange: {
        type: "object",
        properties: {
          name: { type: "string", maxLength: 10 },
          description: { type: "string", maxLength: 100 },
          status: { type: "string", enum: ["Aktif", "Pasif"] },
        },
      },
      Product: {
        type: "object",
        properties: {
          id: { type: "string" },
          code: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          price: { type: "string" },
          category: { type: "string" },
        },
      },
      Season: {
        type: "object",
        properties: {
          id: { type: "string" },
          code: { type: "string" },
          name: { type: "string" },
          startDate: { type: "string", format: "date-time" },
          endDate: { type: "string", format: "date-time" },
          status: { type: "string", enum: ["Aktif", "Pasif"] },
        },
      },
      ProductRange: {
        type: "object",
        properties: {
          id: { type: "string" },
          product: { $ref: "#/components/schemas/Product" },
          range: { $ref: "#/components/schemas/Range" },
          season: { $ref: "#/components/schemas/Season" },
        },
      },
      CreateProductRange: {
        type: "object",
        required: ["productId", "rangeId", "seasonId"],
        properties: {
          productId: { type: "string" },
          rangeId: { type: "string" },
          seasonId: { type: "string" },
        },
      },
      UpdateProductRange: {
        type: "object",
        required: ["rangeId"],
        properties: {
          rangeId: { type: "string" },
        },
      },
    },
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  security: [
    {
      bearerAuth: [],
    },
  ],
}

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="border-b bg-gray-50 px-6 py-4">
        <h1 className="text-2xl font-bold text-gray-900">OrderLab API Documentation</h1>
        <p className="text-sm text-gray-600 mt-1">
          Toptan Satış Portalı API Dokümantasyonu - Swagger UI
        </p>
      </div>
      <div style={{ padding: "20px" }}>
        <SwaggerUI spec={apiDocs} />
      </div>
    </div>
  )
}
