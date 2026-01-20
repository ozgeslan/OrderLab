"use client"

import { useState } from "react"
import Image from "next/image"
import { Heart, ShoppingCart, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSession } from "next-auth/react"
import AddToCartModal from "./add-to-cart-modal"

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

interface ProductCardProps {
  product: Product
  isFavorite: boolean
  cartStatus?: "user" | "sales" | null
  onFavoriteToggle: (productId: string, isFavorite: boolean) => void
  onCartUpdate?: () => void
}

export default function ProductCard({
  product,
  isFavorite,
  cartStatus,
  onFavoriteToggle,
  onCartUpdate,
}: ProductCardProps) {
  const [showAddToCartModal, setShowAddToCartModal] = useState(false)
  const [imageError, setImageError] = useState(false)
  const { data: session } = useSession()

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.stopPropagation()
    onFavoriteToggle(product.id, isFavorite)
  }

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation()
    setShowAddToCartModal(true)
  }

  // Sepet durumu için stil
  const getCardStyle = () => {
    if (cartStatus === "user") {
      return "border-2 border-purple-500"
    } else if (cartStatus === "sales") {
      return "border-2 border-red-500"
    }
    return "border border-gray-200"
  }

  // Ürün görseli URL'i - sadece code varsa oluştur
  const imageUrl = product.imageUrl || (product.code && product.code.trim().length > 0 
    ? `/api/products/${encodeURIComponent(product.code.trim())}/image` 
    : null)

  const handleImageClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    window.open(`/customer/product/${encodeURIComponent(product.code)}`, '_blank')
  }

  // Icon mapping logic - Email kurallarına göre
  const getProductBadges = () => {
    const badges: Array<{ icon: string; alt: string }> = []

    // 1. CarbonPlate: "Yes" ise Icon2 (KARBON PLAKA)
    if (product.carbonPlate?.trim().toUpperCase() === "YES") {
      badges.push({
        icon: "/icons/product-badges/icon2-karbon-plaka.png",
        alt: "Karbon Plaka",
      })
    }

    // 2. Waterproof: "WP" ise Icon1 (LANSMAN), "GTX" ise Icon3 (WATERPROOF) + Icon5 (GORE-TEX)
    const waterproofUpper = product.waterproofing?.trim().toUpperCase()
    if (waterproofUpper === "WP") {
      badges.push({
        icon: "/icons/product-badges/icon1-lansman.png",
        alt: "Lansman",
      })
    } else if (waterproofUpper === "GTX") {
      badges.push({
        icon: "/icons/product-badges/icon3-waterproof.png",
        alt: "Waterproof",
      })
      badges.push({
        icon: "/icons/product-badges/icon5-goretex.png",
        alt: "GORE-TEX",
      })
    }

    // 3. Marketing Level: "X" ise Icon4 (thumbs-up with stars)
    if (product.marketingLevel === "X") {
      badges.push({
        icon: "/icons/product-badges/icon4-marketing-x.png",
        alt: "Marketing Level X",
      })
    }

    return badges
  }

  const productBadges = getProductBadges()

  return (
    <>
      <div
        className={`bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow relative group ${getCardStyle()}`}
      >
        {/* Ürün Görseli */}
        <div 
          className="relative w-full h-64 bg-gray-100 cursor-pointer"
          onClick={handleImageClick}
        >
          {imageUrl && !imageError ? (
            <Image
              src={imageUrl}
              alt={product.name || "Ürün görseli"}
              fill
              className="object-cover"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-200">
              <span className="text-gray-400 text-sm">Görsel yok</span>
            </div>
          )}

          {/* Ürün Rozet İkonları - Üst Sağ (Email kurallarına göre) */}
          {productBadges.length > 0 && (
            <div className="absolute top-2 right-2 flex gap-2 z-10 flex-wrap max-w-[120px] justify-end">
              {productBadges.map((badge, index) => (
                <div
                  key={index}
                  className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm shadow-md flex items-center justify-center overflow-hidden"
                  title={badge.alt}
                >
                  <Image
                    src={badge.icon}
                    alt={badge.alt}
                    width={32}
                    height={32}
                    className="object-contain"
                    onError={(e) => {
                      // Icon yüklenemezse fallback göster
                      const target = e.target as HTMLImageElement
                      target.style.display = "none"
                    }}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Favori İkonu - Üst Sol */}
          <div className="absolute top-2 left-2 z-10">
            <button
              onClick={handleFavoriteClick}
              className={`p-1.5 rounded-full transition-colors ${
                isFavorite
                  ? "bg-red-500 text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? "fill-current" : ""}`} />
            </button>
          </div>

          {/* Sepet Durumu Göstergesi */}
          {cartStatus && (
            <div className="absolute top-2 left-2">
              {cartStatus === "user" ? (
                <div className="bg-purple-500 text-white p-1.5 rounded-full">
                  <ShoppingCart className="w-4 h-4" />
                </div>
              ) : (
                <div className="bg-red-500 text-white p-1.5 rounded-full">
                  <AlertCircle className="w-4 h-4" />
                </div>
              )}
            </div>
          )}

          {/* Sepete Ekle Butonu - Hover'da görünür */}
          <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
            <Button
              onClick={handleAddToCart}
              className="bg-white text-gray-900 hover:bg-gray-100"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              Sepete Ekle
            </Button>
          </div>
        </div>

        {/* Ürün Bilgileri */}
        <div className="p-4">
          <h3 className="font-semibold text-sm text-gray-900 mb-1">{product.code}</h3>
          <p className="text-xs text-gray-600 mb-2 line-clamp-2">{product.name}</p>

          {/* Fiyat */}
          <div className="flex items-center gap-2">
            {product.psfTry && (
              <span className="text-sm font-bold text-gray-900">{product.psfTry} TL</span>
            )}
            {product.psfCurrency && (
              <span className="text-xs text-gray-600">
                {product.psfCurrency.price} {product.psfCurrency.currency}
              </span>
            )}
          </div>

          {/* Ürün Grubu ve Cinsiyet */}
          {(product.productGroup || product.gender) && (
            <div className="mt-2 flex gap-2 text-xs text-gray-500">
              {product.productGroup && <span>{product.productGroup}</span>}
              {product.gender && <span>• {product.gender}</span>}
            </div>
          )}
        </div>
      </div>

      {/* Sepete Ekleme Modal */}
      {showAddToCartModal && (
        <AddToCartModal
          product={product}
          open={showAddToCartModal}
          onClose={() => setShowAddToCartModal(false)}
          onCartUpdate={onCartUpdate}
        />
      )}
    </>
  )
}
