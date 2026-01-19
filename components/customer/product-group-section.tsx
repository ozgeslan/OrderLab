"use client"

import { useState } from "react"
import ProductCard from "./product-card"
import { Button } from "@/components/ui/button"

interface Product {
  id: string
  code: string
  name: string
  brand?: string
  colorDescription?: string
  productGroup?: string
  gender?: string
  marketingLevel?: string
  imageUrl?: string
  psfTry?: number
  psfCurrency?: { price: number; currency: string } | null
  carbonPlate?: string
  waterproofing?: string
  pace?: string
  distance?: string
  surface?: string
  runner?: string
  recommendedAssortment?: string
}

interface Group {
  id: string
  name: string
  description?: string
  order: number
}

interface ProductGroupSectionProps {
  group: Group
  products: Product[]
  favorites: Set<string>
  cartItems: Map<string, "user" | "sales">
  onFavoriteToggle: (productId: string, isFavorite: boolean) => void
  onCartUpdate: () => void
  pageSize?: number
}

export default function ProductGroupSection({
  group,
  products,
  favorites,
  cartItems,
  onFavoriteToggle,
  onCartUpdate,
  pageSize = 20,
}: ProductGroupSectionProps) {
  const [currentPage, setCurrentPage] = useState(1)

  // Sayfalama hesaplamaları
  const totalPages = Math.ceil(products.length / pageSize)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = startIndex + pageSize
  const paginatedProducts = products.slice(startIndex, endIndex)

  // Sayfa değiştiğinde scroll'u yukarı kaydır
  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  if (products.length === 0) {
    return null
  }

  return (
    <div className="mb-12">
      {/* Grup Başlığı */}
      <div className="mb-6">
        <div className="border-2 border-red-500 bg-white px-6 py-3 inline-block">
          <h2 className="text-2xl font-bold text-blue-900">{group.name}</h2>
        </div>
      </div>

      {/* Ürün Listesi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-6">
        {paginatedProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            isFavorite={favorites.has(product.id)}
            cartStatus={cartItems.get(product.id) || null}
            onFavoriteToggle={onFavoriteToggle}
            onCartUpdate={onCartUpdate}
          />
        ))}
      </div>

      {/* Sayfalama */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
          >
            Geri
          </Button>
          {Array.from({ length: Math.min(6, totalPages) }, (_, i) => {
            let pageNum
            if (totalPages <= 6) {
              pageNum = i + 1
            } else if (currentPage <= 3) {
              pageNum = i + 1
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 5 + i
            } else {
              pageNum = currentPage - 2 + i
            }
            return (
              <Button
                key={pageNum}
                variant={currentPage === pageNum ? "default" : "outline"}
                onClick={() => handlePageChange(pageNum)}
              >
                {pageNum}
              </Button>
            )
          })}
          <Button
            variant="outline"
            onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
          >
            İleri
          </Button>
        </div>
      )}
    </div>
  )
}
