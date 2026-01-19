import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// Mock müşteri verileri
const customers = [
  { mainCustomerCode: '120 1 01 0915', mainCustomerName: '291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 01 0915', mainCustomerName: '291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.', locationCode: 'SQM001', locationName: 'ZORLU' },
  { mainCustomerCode: '120 1 01 0879', mainCustomerName: '68 MUTLUSPOR SPOR MALZEMELERİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 01 0879', mainCustomerName: '68 MUTLUSPOR SPOR MALZEMELERİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: 'A001', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 01 0829', mainCustomerName: 'A.T.K.GÜVENLİK LTD.ŞTİ.', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 01 0829', mainCustomerName: 'A.T.K.GÜVENLİK LTD.ŞTİ.', locationCode: 'A001', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 34 01 0189', mainCustomerName: 'ABDULHAKİM TIRAK', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 34 01 0190', mainCustomerName: 'AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ', locationCode: 'AMZ001', locationName: 'AMAZON' },
  { mainCustomerCode: '120 1 34 01 0190', mainCustomerName: 'AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ', locationCode: 'AMZ002', locationName: 'XXXX' },
  { mainCustomerCode: '120 1 34 01 0191', mainCustomerName: 'ARÇELİK ANONİM ŞİRKETİ', locationCode: 'ATL001', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 34 01 0191', mainCustomerName: 'ARÇELİK ANONİM ŞİRKETİ', locationCode: 'ATUAYT', locationName: 'SEVKİYAT' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM019', locationName: 'ADANA' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM017', locationName: 'AKASYA' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM003', locationName: 'AKBATI' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM005', locationName: 'ANKAMALL' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM014', locationName: 'ANKARA CEPA' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM013', locationName: 'ANKARA PANORA' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM012', locationName: 'AQUA' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM004', locationName: 'BORNOVA' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM016', locationName: 'CAPACITY' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM008', locationName: 'CEVAHİR' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM006', locationName: 'İNTERNET' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM018', locationName: 'İSTİNYE' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM001', locationName: 'KANYON' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM009', locationName: 'MARMARA FORUM' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM011', locationName: 'NAUTILUS' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM015', locationName: 'PALLADIUM' },
  { mainCustomerCode: '120 1 34 01 0192', mainCustomerName: 'AY MARKA MAĞAZACILIK A.Ş.', locationCode: 'AYM007', locationName: 'ŞAŞKINBAKKAL' },
  { mainCustomerCode: '120 1 34 01 0193', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB001', locationName: 'DUMMY 1' },
  { mainCustomerCode: '120 1 34 01 0193', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB002', locationName: 'DUMMY 2' },
  { mainCustomerCode: '120 1 34 01 0193', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB003', locationName: 'DUMMY 3' },
  { mainCustomerCode: '120 1 34 01 0193', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB004', locationName: 'DUMMY 4' },
  { mainCustomerCode: '120 1 34 01 0193', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB005', locationName: 'DUMMY 5' },
  { mainCustomerCode: '120 1 34 01 0193', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB006', locationName: 'NO:1 ANKARA DEPO' },
  { mainCustomerCode: '120 1 34 01 0193', mainCustomerName: 'AYAKKABI DÜNYASI KUNDURA SANAYİ VE TİCARET ANONİM ŞİRKETİ', locationCode: 'AKB007', locationName: 'NO1 İNTERNET' },
  { mainCustomerCode: '120 1 34 01 0194', mainCustomerName: 'AHMET KELEŞ ORT.', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 34 01 0195', mainCustomerName: 'ASENA SARIBATUR', locationCode: null, locationName: 'Ana Cari' },
  { mainCustomerCode: '120 1 34 01 0196', mainCustomerName: 'AYBERK ÖZVEREN', locationCode: null, locationName: 'Ana Cari' },
]

export async function POST() {
  try {
    let created = 0
    let updated = 0
    let errors = 0
    const errorDetails: string[] = []

    for (const customer of customers) {
      try {
        const locationCode = customer.locationCode || null

        await prisma.customer.upsert({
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
      } catch (error: unknown) {
        const err = error as { code?: string; message?: string }
        if (err.code === 'P2002') {
          updated++
        } else {
          errors++
          errorDetails.push(`${customer.mainCustomerName}: ${err.message || 'Bilinmeyen hata'}`)
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Müşteri verileri yüklendi',
      stats: {
        total: customers.length,
        created,
        updated,
        errors
      },
      errorDetails: errors > 0 ? errorDetails : undefined
    })
  } catch (error) {
    console.error('Customer seed error:', error)
    return NextResponse.json(
      { error: 'Müşteri verileri yüklenirken hata oluştu' },
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Müşteri verilerini yüklemek için POST isteği gönderin',
    endpoint: '/api/customers/seed',
    method: 'POST'
  })
}
