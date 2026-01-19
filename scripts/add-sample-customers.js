const { PrismaClient } = require("@prisma/client")

const prisma = new PrismaClient()

const sampleCustomers = [
  // 291 METREKARE REKLAM TEKSTİL
  {
    mainCustomerCode: "120 1 01 01 0915",
    mainCustomerName: "291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: null,
  },
  {
    mainCustomerCode: "120 1 01 01 0915",
    mainCustomerName: "291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.",
    locationCode: "SQM001",
    locationName: "ZORLU",
    customerCategory: null,
  },
  // ABDULHAKİM TIRAK
  {
    mainCustomerCode: "120 1 34 01 0017",
    mainCustomerName: "ABDULHAKİM TIRAK",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: null,
  },
  // ABDULLAH AKAR
  {
    mainCustomerCode: "120 1 01 01 0879",
    mainCustomerName: "ABDULLAH AKAR (AKAR SPOR)",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: null,
  },
  {
    mainCustomerCode: "120 1 01 01 0879",
    mainCustomerName: "ABDULLAH AKAR (AKAR SPOR)",
    locationCode: null,
    locationName: "SEVKİYAT",
    customerCategory: null,
  },
  // ACIBADEM
  {
    mainCustomerCode: "120 1 01 01 0829",
    mainCustomerName: "ACIBADEM POLİKLİNİKLERİ A.Ş. - ACIBADEM SPORTS",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: null,
  },
  {
    mainCustomerCode: "120 1 01 01 0829",
    mainCustomerName: "ACIBADEM POLİKLİNİKLERİ A.Ş. - ACIBADEM SPORTS",
    locationCode: "A001",
    locationName: "SEVKİYAT",
    customerCategory: null,
  },
  // AMAZON
  {
    mainCustomerCode: "120.1.34.01.0462",
    mainCustomerName: "AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: null,
  },
  {
    mainCustomerCode: "120.1.34.01.0462",
    mainCustomerName: "AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ",
    locationCode: "AMZ001",
    locationName: "AMAZON",
    customerCategory: null,
  },
  {
    mainCustomerCode: "120.1.34.01.0462",
    mainCustomerName: "AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ",
    locationCode: "AMZ002",
    locationName: "XXXX",
    customerCategory: null,
  },
  // ARÇELİK
  {
    mainCustomerCode: "120 1 01 01 0880",
    mainCustomerName: "ARÇELİK ANONİM ŞİRKETİ",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: null,
  },
  {
    mainCustomerCode: "120 1 01 01 0880",
    mainCustomerName: "ARÇELİK ANONİM ŞİRKETİ",
    locationCode: "A001",
    locationName: "SEVKİYAT",
    customerCategory: null,
  },
  // Ek örnekler
  {
    mainCustomerCode: "120 1 01 01 1001",
    mainCustomerName: "ÖRNEK SPOR MALZEMELERİ A.Ş.",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: "Perakende",
  },
  {
    mainCustomerCode: "120 1 01 01 1001",
    mainCustomerName: "ÖRNEK SPOR MALZEMELERİ A.Ş.",
    locationCode: "OSM001",
    locationName: "MAĞAZA 1",
    customerCategory: "Perakende",
  },
  {
    mainCustomerCode: "120 1 01 01 1001",
    mainCustomerName: "ÖRNEK SPOR MALZEMELERİ A.Ş.",
    locationCode: "OSM002",
    locationName: "MAĞAZA 2",
    customerCategory: "Perakende",
  },
  {
    mainCustomerCode: "120 1 01 01 1002",
    mainCustomerName: "TEST BAYİSİ LTD. ŞTİ.",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: "Toptan",
  },
  {
    mainCustomerCode: "120 1 01 01 1003",
    mainCustomerName: "DEMO CARİ İŞLETMESİ",
    locationCode: null,
    locationName: "Ana Cari",
    customerCategory: "Online",
  },
  {
    mainCustomerCode: "120 1 01 01 1003",
    mainCustomerName: "DEMO CARİ İŞLETMESİ",
    locationCode: "DC001",
    locationName: "DEPO",
    customerCategory: "Online",
  },
]

async function main() {
  console.log("Örnek cari verileri ekleniyor...")

  for (const customer of sampleCustomers) {
    try {
      // locationCode null ise boş string kullan (Prisma unique constraint için)
      const locationCode = customer.locationCode || ""
      
      await prisma.customer.upsert({
        where: {
          mainCustomerCode_locationCode: {
            mainCustomerCode: customer.mainCustomerCode,
            locationCode: locationCode,
          },
        },
        update: {
          mainCustomerName: customer.mainCustomerName,
          locationName: customer.locationName,
          customerCategory: customer.customerCategory,
        },
        create: {
          ...customer,
          locationCode: locationCode,
        },
      })
      console.log(`✓ ${customer.mainCustomerName} - ${customer.locationName || "Ana Cari"} eklendi`)
    } catch (error) {
      console.error(`✗ Hata: ${customer.mainCustomerName}`, error.message)
    }
  }

  const count = await prisma.customer.count()
  console.log(`\nToplam ${count} cari kaydı bulunuyor.`)
}

main()
  .catch((e) => {
    console.error("Hata:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
