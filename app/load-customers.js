const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

// Görüntüden çıkarılan cari verileri
const customers = [
  { mainCustomerCode: '120 1 01 0915', mainCustomerName: '291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 01 0915', mainCustomerName: '291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.', locationCode: 'SQM001', locationName: 'ZORLU' },
  { mainCustomerCode: '120 1 01 0879', mainCustomerName: '68 MUTLUSPOR SPOR MALZEMELERİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 01 0879', mainCustomerName: '68 MUTLUSPOR SPOR MALZEMELERİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: 'A001', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 01 0829', mainCustomerName: 'A.T.K.GÜVENLİK LTD.ŞTİ.', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 01 0829', mainCustomerName: 'A.T.K.GÜVENLİK LTD.ŞTİ.', locationCode: 'A001', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'ABDULHAKİM TIRAK', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ', locationCode: 'AMZ001', locationName: 'AMAZON' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ', locationCode: 'AMZ002', locationName: 'XXXX' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'ARÇELİK ANONİM ŞİRKETİ', locationCode: 'ATL001', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'ARÇELİK ANONİM ŞİRKETİ', locationCode: 'ATUAYT', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM019', locationName: 'ADANA' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM017', locationName: 'AKASYA' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM003', locationName: 'AKBATI' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM005', locationName: 'ANKAMALL' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM014', locationName: 'ANKARA CEPA' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM013', locationName: 'ANKARA PANORA' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM012', locationName: 'AQUA' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM004', locationName: 'BORNOVA' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM016', locationName: 'CAPACITY' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM008', locationName: 'CEVAHİR' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM006', locationName: 'İNTERNET' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM018', locationName: 'İSTİNYE' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM001', locationName: 'KANYON' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM009', locationName: 'MARMARA FORUM' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM011', locationName: 'NAUTILUS' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM015', locationName: 'PALLADIUM' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM007', locationName: 'ŞAŞKINBAKKAL' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB001', locationName: 'DUMMY 1' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB002', locationName: 'DUMMY 2' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB003', locationName: 'DUMMY 3' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB004', locationName: 'DUMMY 4' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB005', locationName: 'DUMMY 5' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB006', locationName: 'NO:1 ANKARA DEPO' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB007', locationName: 'NO1 İNTERNET' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AHMET KELEŞ ORT.', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'ASENA SARIBATUR', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'AYBERK ÖZVEREN', locationCode: null, locationName: 'Ana Cari' },
]

async function main() {
  console.log('Cari verileri yukleniyor...')
  
  let created = 0
  let skipped = 0
  let errors = 0

  for (const customer of customers) {
    try {
      // locationCode null ise boş string olarak kaydet (unique constraint için)
      const locationCode = customer.locationCode || null
      
      const result = await prisma.customer.upsert({
        where: {
          mainCustomerCode_locationCode: {
            mainCustomerCode: customer.mainCustomerCode,
            locationCode: locationCode
          }
        },
        update: {
          mainCustomerName: customer.mainCustomerName,
          locationName: customer.locationName || null
        },
        create: {
          mainCustomerCode: customer.mainCustomerCode,
          mainCustomerName: customer.mainCustomerName,
          locationCode: locationCode,
          locationName: customer.locationName || null
        }
      })
      
      created++
      console.log(`✓ ${customer.mainCustomerName}${customer.locationCode ? ' - ' + customer.locationName : ''}`)
    } catch (error) {
      if (error.code === 'P2002') {
        skipped++
        console.log(`⊘ Zaten mevcut: ${customer.mainCustomerName}${customer.locationCode ? ' - ' + customer.locationName : ''}`)
      } else {
        errors++
        console.error(`✗ Hata: ${customer.mainCustomerName}`, error.message)
      }
    }
  }

  console.log('\n=== Ozet ===')
  console.log(`Olusturulan: ${created}`)
  console.log(`Atlanan: ${skipped}`)
  console.log(`Hata: ${errors}`)
  console.log(`Toplam: ${customers.length}`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
