"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import OrderSummaryTable from "@/components/customer/order-summary-table"
import ContractModal from "@/components/customer/contract-modal"
import { Download, FileText, CheckCircle } from "lucide-react"
import { useSession } from "next-auth/react"

interface OrderItem {
  id: string
  product: {
    id: string
    code: string
    name: string
    productCategory: string | null
    division: string | null
    gender: string | null
    productVertical: string | null
  }
  location: {
    locationCode: string | null
    locationName: string | null
  } | null
  quantity: number
  sizeQuantities: string | null
  unitPrice: any
  totalPrice: any
}

interface Order {
  id: string
  status: string
  totalAmount: any
  totalQuantity: number
  description: string | null
  contractApproved: boolean
  customer: {
    paymentMethod: string | null
    paymentTerms: string | null
  }
  season: {
    name: string
  }
  items: OrderItem[]
}

export default function OrderSummaryPage() {
  const params = useParams()
  const router = useRouter()
  const { data: session } = useSession()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [description, setDescription] = useState("")
  const [contractApproved, setContractApproved] = useState(false)
  const [showContractModal, setShowContractModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (params.id) {
      loadOrder()
    }
  }, [params.id])

  const loadOrder = async () => {
    try {
      const response = await fetch(`/api/customer/orders/${params.id}`)
      if (!response.ok) {
        throw new Error("Sipariş yüklenemedi")
      }
      const data = await response.json()
      setOrder(data)
      setDescription(data.description || "")
      setContractApproved(data.contractApproved || false)
    } catch (error) {
      console.error("Sipariş yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async () => {
    if (!contractApproved) {
      alert("Sözleşme onaylanmalıdır")
      return
    }

    if (description.length > 200) {
      alert("Açıklama en fazla 200 karakter olabilir")
      return
    }

    setSubmitting(true)
    try {
      // Önce açıklamayı güncelle
      if (description !== order?.description) {
        await fetch(`/api/customer/orders/${params.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description }),
        })
      }

      // Sonra onaya gönder
      const response = await fetch(`/api/customer/orders/${params.id}/submit`, {
        method: "POST",
      })

      if (!response.ok) {
        throw new Error("Sipariş onaya gönderilemedi")
      }

      alert("Sipariş onaya gönderildi")
      router.push("/customer/orders")
    } catch (error) {
      console.error("Sipariş gönderme hatası:", error)
      alert("Sipariş onaya gönderilemedi")
    } finally {
      setSubmitting(false)
    }
  }

  const handleExportExcel = () => {
    window.open(`/api/customer/orders/${params.id}/export-excel`, "_blank")
  }

  const handleExportPDF = () => {
    window.open(`/api/customer/orders/${params.id}/export-pdf`, "_blank")
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Yükleniyor...</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Sipariş bulunamadı</p>
      </div>
    )
  }

  const canEdit = order.status === "Beklemede"

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sipariş Föyü</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportExcel}>
            <Download className="w-4 h-4 mr-2" />
            Excel İndir
          </Button>
          <Button variant="outline" onClick={handleExportPDF}>
            <FileText className="w-4 h-4 mr-2" />
            PDF İndir
          </Button>
        </div>
      </div>

      {/* Sipariş Bilgileri */}
      <div className="bg-white border rounded-lg p-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-sm font-medium text-gray-500">Sipariş No</Label>
            <p className="text-sm font-semibold">{order.id}</p>
          </div>
          <div>
            <Label className="text-sm font-medium text-gray-500">Sezon</Label>
            <p className="text-sm font-semibold">{order.season.name}</p>
          </div>
          <div>
            <Label className="text-sm font-medium text-gray-500">Durum</Label>
            <p className="text-sm font-semibold">{order.status}</p>
          </div>
          <div>
            <Label className="text-sm font-medium text-gray-500">Toplam Ürün Adedi</Label>
            <p className="text-sm font-semibold">{order.totalQuantity}</p>
          </div>
          <div>
            <Label className="text-sm font-medium text-gray-500">Toplam Sepet Tutarı</Label>
            <p className="text-sm font-semibold">
              €{parseFloat(order.totalAmount.toString()).toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Ödeme Bilgileri */}
      <div className="bg-white border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Ödeme Bilgileri</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-sm font-medium text-gray-500">Ödeme Şekli</Label>
            <p className="text-sm">{order.customer.paymentMethod || "-"}</p>
          </div>
          <div>
            <Label className="text-sm font-medium text-gray-500">Vade Bilgisi</Label>
            <p className="text-sm">{order.customer.paymentTerms || "-"}</p>
          </div>
        </div>
      </div>

      {/* Özet Tablo */}
      <div className="bg-white border rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-4">Sipariş Özeti</h2>
        <OrderSummaryTable items={order.items} />
      </div>

      {/* Açıklama Alanı */}
      {canEdit && (
        <div className="bg-white border rounded-lg p-6">
          <Label htmlFor="description" className="text-sm font-medium mb-2 block">
            Açıklama (Opsiyonel)
          </Label>
          <Input
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
            placeholder="Maksimum 200 karakter"
          />
          <p className="text-xs text-gray-500 mt-1">
            {description.length}/200 karakter
          </p>
        </div>
      )}

      {/* Sözleşme Onay */}
      <div className="bg-white border rounded-lg p-6">
        <div className="flex items-start gap-3">
          <Checkbox
            id="contract"
            checked={contractApproved}
            onCheckedChange={(checked) => setContractApproved(checked === true)}
            disabled={!canEdit}
          />
          <div className="flex-1">
            <Label htmlFor="contract" className="text-sm font-medium cursor-pointer">
              Satürn Spor ile Cari arasındaki sözleşmeyi okudum ve kabul ediyorum.{" "}
              <button
                type="button"
                onClick={() => setShowContractModal(true)}
                className="text-blue-600 hover:underline"
              >
                Sözleşme metnini görüntüle
              </button>
            </Label>
          </div>
        </div>
      </div>

      {/* Aksiyon Butonları */}
      {canEdit && (
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => router.back()}>
            Geri
          </Button>
          <Button onClick={handleSubmit} disabled={submitting || !contractApproved}>
            <CheckCircle className="w-4 h-4 mr-2" />
            {submitting ? "Gönderiliyor..." : "Siparişi Bitir"}
          </Button>
        </div>
      )}

      {!canEdit && (
        <div className="flex justify-end">
          <Button variant="outline" onClick={() => router.push("/customer/orders")}>
            Siparişlerime Dön
          </Button>
        </div>
      )}

      {/* Sözleşme Modal */}
      <ContractModal open={showContractModal} onClose={() => setShowContractModal(false)} />
    </div>
  )
}
