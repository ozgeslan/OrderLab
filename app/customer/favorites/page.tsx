"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { Heart, ShoppingCart, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Package, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import AddToCartModal from "@/components/customer/add-to-cart-modal"

interface FavoriteProduct {
  id: string
  productId: string
  createdAt: string
  product: {
    id: string
    code: string
    name: string
    productGroup?: string
    productCategory?: string
    gender?: string
    productVertical?: string
    image?: string
    recommendedAssortment?: string
    range?: string
    bafPrice?: number | null
    psfPrice?: number | null
  }
}

interface GroupedFavorites {
  [key: string]: FavoriteProduct[]
}

export default function FavoritesPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [favorites, setFavorites] = useState<GroupedFavorites>({})
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [groupPages, setGroupPages] = useState<Record<string, number>>({})
  const [addingToCart, setAddingToCart] = useState<string | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<FavoriteProduct["product"] | null>(null)
  const [showCartModal, setShowCartModal] = useState(false)

  const ITEMS_PER_PAGE = 20
  const ITEMS_PER_ROW = 5

  const loadFavorites = useCallback(async () => {
    if (!session?.seasonId) return

    setLoading(true)
    try {
      const response = await fetch("/api/customer/favorites")
      if (response.ok) {
        const data = await response.json()
        setFavorites(data.grouped || {})
        setTotal(data.total || 0)
        
        // Tüm grupları varsayılan olarak aç
        const groupNames = Object.keys(data.grouped || {})
        setExpandedGroups(new Set(groupNames))
        
        // Her grup için sayfa 1'den başla
        const initialPages: Record<string, number> = {}
        groupNames.forEach(group => {
          initialPages[group] = 1
        })
        setGroupPages(initialPages)
      }
    } catch (error) {
      console.error("Favoriler yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }, [session?.seasonId])

  useEffect(() => {
    if (session?.seasonId) {
      loadFavorites()
    }
  }, [session?.seasonId, loadFavorites])

  const toggleGroup = (groupName: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev)
      if (newSet.has(groupName)) {
        newSet.delete(groupName)
      } else {
        newSet.add(groupName)
      }
      return newSet
    })
  }

  const handleRemoveFromFavorites = async (productId: string) => {
    try {
      const response = await fetch(`/api/customer/favorites/${productId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        loadFavorites()
      }
    } catch (error) {
      console.error("Favoriden çıkarma hatası:", error)
    }
  }

  const handleAddSingleToCart = (product: FavoriteProduct["product"]) => {
    setSelectedProduct(product)
    setShowCartModal(true)
  }

  const handleAddCategoryToCart = async (groupName: string) => {
    setAddingToCart(groupName)
    try {
      const response = await fetch("/api/customer/favorites/bulk-to-cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productGroup: groupName }),
      })
      
      if (response.ok) {
        const result = await response.json()
        alert(`${result.addedCount} ürün sepete eklendi`)
      } else {
        const error = await response.json()
        alert(error.error || "Bir hata oluştu")
      }
    } catch (error) {
      console.error("Toplu sepete ekleme hatası:", error)
      alert("Bir hata oluştu")
    } finally {
      setAddingToCart(null)
    }
  }

  const getPagedProducts = (products: FavoriteProduct[], groupName: string) => {
    const currentPage = groupPages[groupName] || 1
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    const end = start + ITEMS_PER_PAGE
    return products.slice(start, end)
  }

  const getTotalPages = (products: FavoriteProduct[]) => {
    return Math.ceil(products.length / ITEMS_PER_PAGE)
  }

  const handlePageChange = (groupName: string, page: number) => {
    setGroupPages(prev => ({
      ...prev,
      [groupName]: page,
    }))
  }

  // Boş state
  if (!loading && total === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
          <Heart className="w-12 h-12 text-gray-400" />
        </div>
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Favorileriniz boş</h2>
        <p className="text-gray-600 mb-6 max-w-md">
          Favorilerinize ürün ekleyerek burada görüntüleyebilirsiniz.
        </p>
        <Button onClick={() => router.push("/customer")} className="bg-blue-600 hover:bg-blue-700">
          <Package className="w-4 h-4 mr-2" />
          Ürünlere Git
        </Button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Favoriler yükleniyor...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Favorilerim</h1>
          <p className="text-gray-600 mt-1">{total} ürün</p>
        </div>
      </div>

      {/* Product Group bazında kategoriler */}
      {Object.entries(favorites).map(([groupName, products]) => (
        <Card key={groupName} className="overflow-hidden">
          {/* Kategori başlığı */}
          <div 
            className="flex items-center justify-between p-4 bg-gray-50 border-b cursor-pointer hover:bg-gray-100 transition-colors"
            onClick={() => toggleGroup(groupName)}
          >
            <div className="flex items-center gap-3">
              {expandedGroups.has(groupName) ? (
                <ChevronUp className="w-5 h-5 text-gray-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-500" />
              )}
              <h2 className="text-lg font-semibold text-gray-900">{groupName}</h2>
              <span className="text-sm text-gray-500">({products.length} ürün)</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                handleAddCategoryToCart(groupName)
              }}
              disabled={addingToCart === groupName}
              className="bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              {addingToCart === groupName ? "Ekleniyor..." : "Bu Kategoriyi Sepete Ekle"}
            </Button>
          </div>

          {/* Ürünler */}
          {expandedGroups.has(groupName) && (
            <div className="p-4">
              {/* Ürün grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {getPagedProducts(products, groupName).map((favorite) => (
                  <div
                    key={favorite.id}
                    className="bg-white border rounded-lg overflow-hidden hover:shadow-md transition-shadow"
                  >
                    {/* Ürün görseli */}
                    <div className="relative aspect-square bg-gray-100">
                      {favorite.product.image || favorite.product.code ? (
                        <Image
                          src={favorite.product.image || `/api/products/${encodeURIComponent(favorite.product.code)}/image`}
                          alt={favorite.product.name}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="w-12 h-12 text-gray-300" />
                        </div>
                      )}
                      {/* Favoriden çıkar butonu */}
                      <button
                        onClick={() => handleRemoveFromFavorites(favorite.product.id)}
                        className="absolute top-2 right-2 p-1.5 bg-white rounded-full shadow-sm hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>

                    {/* Ürün bilgileri */}
                    <div className="p-3 space-y-2">
                      <p className="text-xs text-gray-500 font-medium">{favorite.product.code}</p>
                      <h3 className="text-sm font-semibold text-gray-900 line-clamp-2">
                        {favorite.product.name}
                      </h3>
                      
                      <div className="text-xs text-gray-500 space-y-1">
                        {favorite.product.productCategory && (
                          <p>Kategori: {favorite.product.productCategory}</p>
                        )}
                        {favorite.product.gender && (
                          <p>Cinsiyet: {favorite.product.gender}</p>
                        )}
                        {favorite.product.productVertical && (
                          <p>Vertical: {favorite.product.productVertical}</p>
                        )}
                      </div>

                      {/* Fiyat bilgileri */}
                      <div className="pt-2 border-t space-y-1">
                        {favorite.product.bafPrice && (
                          <p className="text-xs">
                            <span className="text-gray-500">BAF:</span>{" "}
                            <span className="font-medium">€{favorite.product.bafPrice.toFixed(2)}</span>
                          </p>
                        )}
                        {favorite.product.psfPrice && (
                          <p className="text-xs">
                            <span className="text-gray-500">PSF:</span>{" "}
                            <span className="font-medium">€{favorite.product.psfPrice.toFixed(2)}</span>
                          </p>
                        )}
                      </div>

                      {/* Sepete ekle butonu */}
                      <Button
                        size="sm"
                        className="w-full mt-2 bg-blue-600 hover:bg-blue-700"
                        onClick={() => handleAddSingleToCart(favorite.product)}
                      >
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        Sepete Ekle
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {getTotalPages(products) > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(groupName, (groupPages[groupName] || 1) - 1)}
                    disabled={(groupPages[groupName] || 1) === 1}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Önceki
                  </Button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: getTotalPages(products) }, (_, i) => i + 1).map((page) => (
                      <Button
                        key={page}
                        variant={page === (groupPages[groupName] || 1) ? "default" : "outline"}
                        size="sm"
                        className="w-8 h-8 p-0"
                        onClick={() => handlePageChange(groupName, page)}
                      >
                        {page}
                      </Button>
                    ))}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(groupName, (groupPages[groupName] || 1) + 1)}
                    disabled={(groupPages[groupName] || 1) === getTotalPages(products)}
                  >
                    Sonraki
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      ))}

      {/* Sepete Ekle Modal */}
      {showCartModal && selectedProduct && (
        <AddToCartModal
          product={{
            id: selectedProduct.id,
            code: selectedProduct.code,
            name: selectedProduct.name,
            productGroup: selectedProduct.productGroup || "",
            gender: selectedProduct.gender || "",
            recommendedAssortment: selectedProduct.recommendedAssortment || "",
            range: selectedProduct.range || "",
          }}
          open={showCartModal}
          onClose={() => {
            setShowCartModal(false)
            setSelectedProduct(null)
          }}
          onCartUpdate={() => {
            setShowCartModal(false)
            setSelectedProduct(null)
            loadFavorites()
          }}
        />
      )}
    </div>
  )
}
