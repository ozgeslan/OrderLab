"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Download, FileText, Eye } from "lucide-react"

interface Order {
  id: string
  season: string
  location: string
  createdAt: string
  firstQuantity: number
  lastQuantity: number
  firstAmount: number
  lastAmount: number
  totalQuantity: number
  totalAmount: number
  status: string
}

export default function OrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadOrders()
  }, [])

  const loadOrders = async () => {
    try {
      const response = await fetch("/api/customer/orders")
      if (!response.ok) {
        throw new Error("Siparişler yüklenemedi")
      }
      const data = await response.json()
      setOrders(data)
    } catch (error) {
      console.error("Siparişler yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleView = (orderId: string) => {
    router.push(`/customer/orders/${orderId}`)
  }

  const handleExportExcel = () => {
    window.open("/api/customer/orders/export-excel", "_blank")
  }

  const handleExportPDF = () => {
    window.open("/api/customer/orders/export-pdf", "_blank")
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Beklemede":
        return "bg-yellow-100 text-yellow-800"
      case "Onaya Gönderildi":
        return "bg-blue-100 text-blue-800"
      case "Onaylandı":
        return "bg-green-100 text-green-800"
      case "Reddedildi":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Yükleniyor...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Siparişlerim</h1>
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

      {orders.length === 0 ? (
        <div className="bg-white border rounded-lg p-12 text-center">
          <p className="text-gray-500">Henüz siparişiniz bulunmamaktadır.</p>
        </div>
      ) : (
        <div className="bg-white border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Sezon</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                  Lokasyon
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Tarih</th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                  İlk Ürün Adedi
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                  Son Ürün Adedi
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                  İlk Sipariş Tutarı
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                  Son Sipariş Tutarı
                </th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">
                  Durum
                </th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">
                  İşlemler
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-t hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm">{order.season}</td>
                  <td className="px-4 py-3 text-sm">{order.location}</td>
                  <td className="px-4 py-3 text-sm">
                    {new Date(order.createdAt).toLocaleDateString("tr-TR")}
                  </td>
                  <td className="px-4 py-3 text-sm text-right">{order.firstQuantity}</td>
                  <td className="px-4 py-3 text-sm text-right">{order.lastQuantity}</td>
                  <td className="px-4 py-3 text-sm text-right">
                    €{order.firstAmount.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right">
                    €{order.lastAmount.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleView(order.id)}
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      Görüntüle
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
