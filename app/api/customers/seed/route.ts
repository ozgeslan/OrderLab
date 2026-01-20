import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// Mock müşteri verileri
const customers: Array<{
  mainCustomerCode: string
  mainCustomerName: string
  locationCode: string | null
  locationName: string | null
  customerCategory?: string | null
  paymentMethod?: string | null
  paymentTerms?: string | null
}> = [
  { mainCustomerCode: '120 1 01 01 0915', mainCustomerName: '291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '90 gün' },
  { mainCustomerCode: '120 1 01 01 0915', mainCustomerName: '291 METREKARE REKLAM TEKSTİL SAN. VE TİC. LTD. ŞTİ.', locationCode: 'SQM001', locationName: 'ZORLU', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0879', mainCustomerName: '68 MUTLUSPOR SPOR MALZEMELERİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '60 gün' },
  { mainCustomerCode: '120 1 01 01 0879', mainCustomerName: '68 MUTLUSPOR SPOR MALZEMELERİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: 'M00', locationName: 'SEVKİYAT', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '45 gün' },
  { mainCustomerCode: '120 1 01 01 0847', mainCustomerName: 'A.T.K.GÜVENLİK LTD.ŞTİ.', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0966', mainCustomerName: 'A.T.Ü.TURİZM İŞLETMECİLİĞİ ANONİM ŞİRKETİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0829', mainCustomerName: 'ABDULHAKİM TIRAK', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '30 gün' },
  { mainCustomerCode: '120 1 01 01 0829', mainCustomerName: 'ABDULHAKİM TIRAK', locationCode: 'A001', locationName: 'SEVKİYAT', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 07 01 0722', mainCustomerName: 'ABDULLAH AKAR (AKAR SPOR)', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '120 gün' },
  { mainCustomerCode: '120 1 07 01 0722', mainCustomerName: 'ABDULLAH AKAR (AKAR SPOR)', locationCode: 'A001', locationName: 'SEVKİYAT', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '90 gün' },
  { mainCustomerCode: '120 1 01 01 0977', mainCustomerName: 'ABDURRAHİM ÇAYLAR', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 34 01 0017', mainCustomerName: 'ACIBADEM POLİKLİNİKLERİ A.Ş. - ACIBADEM SPORTS', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0963', mainCustomerName: 'ACSİGHT İŞ ÇÖZÜMLERİ ARAŞTIRMA VE DANIŞMANLIK A.Ş.', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '45 gün' },
  { mainCustomerCode: '120 1 01 01 0945', mainCustomerName: 'AFC GİYİM SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 34 01 0018', mainCustomerName: 'AĞAOĞLU TURİZM VE İNŞAAT A.Ş.', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0872', mainCustomerName: 'AHMET ÇALIŞIR - BATI SOĞUTMA SİSTEMLERİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '30 gün' },
  { mainCustomerCode: '120 1 01 01 0878', mainCustomerName: 'AHMET KELEŞ ORT.', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0951', mainCustomerName: 'AHMET ŞÜKRÜ KANARYA', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 34 01 0123', mainCustomerName: 'AHMET YUSUF ERGÜL', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '90 gün' },
  { mainCustomerCode: '120 1 01 01 0910', mainCustomerName: 'AKBAK SAĞLIK HİZMETLERİ İNŞAAT SANAYİ VE TİCARET ANONİM ŞİRK', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 34 01 1915', mainCustomerName: 'Akbank T.A.Ş', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '60 gün' },
  { mainCustomerCode: '120 1 01 01 0903', mainCustomerName: 'AKTAŞ İLETİŞİM', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '45 gün' },
  { mainCustomerCode: '120 1 34 01 0720', mainCustomerName: 'ALTAY DAY.TÜK.MAL.İNŞ.SPOR MALZ.OTO VE TEKS.SAN.TİC.LTD.ŞTİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120.1.34.01.0462', mainCustomerName: 'AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ', locationCode: 'AMZ001', locationName: 'AMAZON', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120.1.34.01.0462', mainCustomerName: 'AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '30 gün' },
  { mainCustomerCode: '120.1.34.01.0462', mainCustomerName: 'AMAZON TURKEY PERAKENDE HİZMETLERİ LİMİTED ŞİRKETİ', locationCode: 'AMZ002', locationName: 'XXXX', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0880', mainCustomerName: 'ARÇELİK ANONİM ŞİRKETİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '120 gün' },
  { mainCustomerCode: '120 1 01 01 0880', mainCustomerName: 'ARÇELİK ANONİM ŞİRKETİ', locationCode: 'A001', locationName: 'SEVKİYAT', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '90 gün' },
  { mainCustomerCode: '120 1 07 01 0721', mainCustomerName: 'AREM TASARIM TEKS.ORG.SAN.VE TİC.LTD.ŞTİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 1018', mainCustomerName: 'ARENA BİNA ELEKTRONİK SİSTEMLERİ TEKNOLOJİ SAN.TİC.LTD.ŞTİ.', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0925', mainCustomerName: 'ARMEDA MÜHENDİSLİK ELEKTRİK İNŞAAT SANAYİ VE TİCARET LİMİTED ŞİRKETİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '45 gün' },
  { mainCustomerCode: '120 01 34 0363', mainCustomerName: 'ASENA SARIBATUR', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Nakit', paymentTerms: null },
  { mainCustomerCode: '120 02 01 0001', mainCustomerName: 'ASICS EUROPE B.V.', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: null },
  { mainCustomerCode: '120 1 01 01 0863', mainCustomerName: 'ASİLKAR HIZLI KARGO TAŞIMACILIK TİCARET ANONİM ŞİRKETİ', locationCode: null, locationName: 'Ana Cari', customerCategory: null, paymentMethod: 'Çek', paymentTerms: '30 gün' },
]

export async function POST() {
  try {
    let created = 0
    let updated = 0
    let errors = 0
    const errorDetails: string[] = []

    for (const customer of customers) {
      try {
        // locationCode null ise boş string kullan (PostgreSQL unique constraint için)
        const locationCode = customer.locationCode || ""

        // Önce kaydın var olup olmadığını kontrol et
        const existing = await prisma.customer.findUnique({
          where: {
            mainCustomerCode_locationCode: {
              mainCustomerCode: customer.mainCustomerCode,
              locationCode: locationCode
            }
          }
        })

        if (existing) {
          // Kayıt varsa güncelle
          await prisma.customer.update({
            where: {
              mainCustomerCode_locationCode: {
                mainCustomerCode: customer.mainCustomerCode,
                locationCode: locationCode
              }
            },
            data: {
              mainCustomerName: customer.mainCustomerName,
              locationName: customer.locationName || null,
              customerCategory: customer.customerCategory || null,
              paymentMethod: customer.paymentMethod || null,
              paymentTerms: customer.paymentTerms || null
            }
          })
          updated++
        } else {
          // Kayıt yoksa oluştur
          await prisma.customer.create({
            data: {
              mainCustomerCode: customer.mainCustomerCode,
              mainCustomerName: customer.mainCustomerName,
              locationCode: locationCode,
              locationName: customer.locationName || null,
              customerCategory: customer.customerCategory || null,
              paymentMethod: customer.paymentMethod || null,
              paymentTerms: customer.paymentTerms || null
            }
          })
          created++
        }
      } catch (error: unknown) {
        const err = error as { code?: string; message?: string }
        errors++
        const errorMsg = `${customer.mainCustomerCode} - ${customer.mainCustomerName} (${customer.locationCode || 'Ana Cari'}): ${err.code || 'HATA'} - ${err.message || 'Bilinmeyen hata'}`
        errorDetails.push(errorMsg)
        console.error('Cari ekleme hatası:', errorMsg)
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
      errorDetails: errors > 0 ? errorDetails : undefined,
      summary: errors > 0 
        ? `${errors} kayıt için hata oluştu. Detaylar için errorDetails'e bakın.`
        : 'Tüm kayıtlar başarıyla işlendi.'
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
