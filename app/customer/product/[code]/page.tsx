"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import { useSession } from "next-auth/react"
import ProductDetail from "@/components/customer/product-detail"
import { useRouter } from "next/navigation"

interface ProductDetailData {
  product: {
    id: string
    code: string
    name: string
    brand?: string
    styleCode?: string
    colorCode?: string
    colorDescription?: string
    modelName?: string
    collectionName?: string
    productGroup?: string
    gender?: string
    division?: string
    sub1?: string
    sub2?: string
    marketingLevel?: string
    psfTry?: number
    psfCurrency?: { price: number; currency: string } | null
    waterproofing?: string
    heelHeight?: string
    carbonPlate?: string
    pronationType?: string
    cushioning?: string
    pace?: string
    distance?: string
    surface?: string
    runner?: string
    recommendedAssortment?: string
  }
  colorVariants: Array<{
    id: string
    code: string
    name: string
    colorCode?: string
    colorDescription?: string
  }>
  assortment?: {
    id: string
    code: string
    items: Array<{ sizeUS: string; quantity: number }>
  }
  productRange?: {
    id: string
    range: {
      items: Array<{ sizeUS: string }>
    }
  }
}

export default function ProductDetailPage() {
  const params = useParams()
  const { data: session } = useSession()
  const router = useRouter()
  const [productData, setProductData] = useState<ProductDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const productCode = params?.code as string

  useEffect(() => {
    if (!productCode || !session?.seasonId) {
      return
    }

    const loadProductDetail = async () => {
      setLoading(true)
      setError(null)
      try {
        const response = await fetch(`/api/customer/products/${encodeURIComponent(productCode)}`)
        if (!response.ok) {
          if (response.status === 404) {
            setError("Ürün bulunamadı")
          } else {
            setError("Ürün detayları yüklenirken bir hata oluştu")
          }
          return
        }
        const data = await response.json()
        setProductData(data)
      } catch (err) {
        console.error("Ürün detay yükleme hatası:", err)
        setError("Ürün detayları yüklenirken bir hata oluştu")
      } finally {
        setLoading(false)
      }
    }

    loadProductDetail()
  }, [productCode, session?.seasonId])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Yükleniyor...</p>
        </div>
      </div>
    )
  }

  if (error || !productData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            {error || "Ürün bulunamadı"}
          </h1>
          <button
            onClick={() => router.push("/customer")}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Ana Sayfaya Dön
          </button>
        </div>
      </div>
    )
  }

  return <ProductDetail productData={productData} />
}
