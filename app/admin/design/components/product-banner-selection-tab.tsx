"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import ProductBannerMatrixTable from "@/components/admin/product-banner-matrix-table"

interface Banner {
  id: string
  name: string
}

interface ProductRow {
  productId: string
  productCode: string
  styleCode: string
  productName: string
  productGroup: string
  banners: Record<string, boolean>
}

export default function ProductBannerSelectionTab() {
  const [banners, setBanners] = useState<Banner[]>([])
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    loadMatrix()
  }, [])

  const loadMatrix = async () => {
    try {
      setLoading(true)
      setError("")
      const response = await fetch("/api/admin/design/product-banner-matrix")
      if (response.ok) {
        const data = await response.json()
        setBanners(data.banners || [])
        setProducts(data.products || [])
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error("API hatası:", response.status, errorData)
        setError(`Veri yüklenirken bir hata oluştu: ${errorData.error || response.statusText}`)
      }
    } catch (error: any) {
      console.error("Matrix yükleme hatası:", error)
      setError(`Veri yüklenirken bir hata oluştu: ${error.message || "Bilinmeyen hata"}`)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = async (
    updates: { productId: string; bannerId: string; value: boolean }[]
  ) => {
    try {
      const response = await fetch("/api/admin/design/product-banner-matrix", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      })

      if (!response.ok) {
        throw new Error("Güncelleme başarısız")
      }

      // Başarılı güncelleme sonrası matrix'i yeniden yükle
      await loadMatrix()
    } catch (error) {
      console.error("Güncelleme hatası:", error)
      throw error
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-gray-500">
          Yükleniyor...
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-red-500">
          {error}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ürün - Grup Seçimi</CardTitle>
        <CardDescription>
          Ürünleri gruplara atayın. Bir ürün birden fazla grupta yer alabilir. Excel şablonu indirip toplu güncelleme yapabilirsiniz.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ProductBannerMatrixTable
          banners={banners}
          products={products}
          onUpdate={handleUpdate}
          onRefresh={loadMatrix}
        />
      </CardContent>
    </Card>
  )
}
