"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

interface ContractModalProps {
  open: boolean
  onClose: () => void
}

export default function ContractModal({ open, onClose }: ContractModalProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Sözleşme Metni</DialogTitle>
          <DialogClose />
        </DialogHeader>
        <div className="space-y-4 p-4">
          <div className="prose max-w-none">
            <h2 className="text-xl font-bold mb-4">Satürn Spor ile Cari Arasındaki Sözleşme</h2>
            
            <p className="mb-4">
              Bu sözleşme, Satürn Spor Malzemeleri Ticaret A.Ş. (bundan böyle "Satürn Spor" olarak anılacaktır) 
              ile aşağıda belirtilen cari (bundan böyle "Cari" olarak anılacaktır) arasında imzalanmıştır.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">1. TARAFLAR</h3>
            <p className="mb-4">
              <strong>Satürn Spor:</strong> Satürn Spor Malzemeleri Ticaret A.Ş.<br />
              <strong>Cari:</strong> Sipariş veren taraf
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">2. KONU</h3>
            <p className="mb-4">
              Bu sözleşme, Satürn Spor'un ürünlerinin Cari'ye satışı ve teslimatı ile ilgili 
              koşulları düzenlemektedir.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">3. SİPARİŞ VE TESLİMAT</h3>
            <p className="mb-4">
              Cari, siparişlerini bu platform üzerinden verebilir. Siparişler, Satürn Spor tarafından 
              onaylandıktan sonra üretim ve teslimat sürecine alınır. Teslimat süreleri, ürün stok 
              durumuna ve sezon takvimine göre belirlenir.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">4. FİYATLANDIRMA VE ÖDEME</h3>
            <p className="mb-4">
              Ürün fiyatları, sipariş tarihinde geçerli olan fiyat listesine göre belirlenir. 
              Ödeme koşulları, Cari'nin ödeme şekli ve vade bilgilerine göre düzenlenir. 
              Fiyatlar, sezon sonuna kadar geçerlidir.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">5. İPTAL VE İADE</h3>
            <p className="mb-4">
              Siparişler, onaya gönderildikten sonra Satürn Spor'un onayı olmadan iptal edilemez. 
              İade koşulları, ürün durumuna ve sezon takvimine göre belirlenir.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">6. SORUMLULUK</h3>
            <p className="mb-4">
              Satürn Spor, ürünlerin kalitesi ve teslimatından sorumludur. Cari, sipariş verdiği 
              ürünlerin özelliklerini ve miktarlarını kontrol etmekle yükümlüdür.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">7. GİZLİLİK</h3>
            <p className="mb-4">
              Taraflar, bu sözleşme kapsamında paylaşılan tüm bilgilerin gizliliğini korumakla 
              yükümlüdür.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">8. UYUŞMAZLIK ÇÖZÜMÜ</h3>
            <p className="mb-4">
              Bu sözleşmeden kaynaklanan uyuşmazlıklar, öncelikle taraflar arasında görüşmelerle 
              çözülmeye çalışılır. Çözülemediği takdirde, Türkiye Cumhuriyeti yasalarına göre 
              çözüme kavuşturulur.
            </p>

            <p className="mt-6 text-sm text-gray-600">
              Bu sözleşme, sipariş veren tarafın onayı ile yürürlüğe girer.
            </p>
          </div>
        </div>
        <div className="flex justify-end mt-4">
          <Button onClick={onClose}>Kapat</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
