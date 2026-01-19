"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useSearchParams } from "next/navigation"
import BannerSection from "@/components/customer/banner-section"
import Footer from "@/components/customer/footer"
import ProductGroupSection from "@/components/customer/product-group-section"
import ProductFilters from "@/components/customer/product-filters"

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

interface GroupData {
  group: {
    id: string
    name: string
    description?: string
    order: number
  }
  total: number
  totalPages: number
  products: Product[]
}

export default function CustomerHome() {
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  const [groupsData, setGroupsData] = useState<GroupData[]>([])
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [cartItems, setCartItems] = useState<Map<string, "user" | "sales">>(new Map())
  const [loading, setLoading] = useState(false)
  const [sort, setSort] = useState<"asc" | "desc">("asc")
  const [filters, setFilters] = useState<Record<string, string[]>>({
    productGroup: [],
    gender: [],
    division: [],
    sub1: [],
    sub2: [],
    collectionName: [],
    productName: [],
    color: [],
  })
  const [availableOptions, setAvailableOptions] = useState<{
    productGroup: string[]
    gender: string[]
    division: string[]
    sub1: string[]
    sub2: string[]
    collectionName: string[]
    color: string[]
  }>({
    productGroup: [],
    gender: [],
    division: [],
    sub1: [],
    sub2: [],
    collectionName: [],
    color: [],
  })

  // URL'den filtreleri oku
  useEffect(() => {
    if (!searchParams) return

    const urlFilters: Record<string, string[]> = {
      productGroup: [],
      gender: [],
      division: [],
      sub1: [],
      sub2: [],
      collectionName: [],
      productName: [],
      color: [],
    }

    const gender = searchParams.get("gender")
    if (gender) urlFilters.gender = [gender]

    const productGroup = searchParams.get("productGroup")
    if (productGroup) urlFilters.productGroup = [productGroup]

    const sub1 = searchParams.get("sub1")
    if (sub1) urlFilters.sub1 = [sub1]

    const sub2 = searchParams.get("sub2")
    if (sub2) urlFilters.sub2 = [sub2]

    // Filtreleri güncelle
    setFilters((prev) => ({
      ...prev,
      gender: urlFilters.gender,
      productGroup: urlFilters.productGroup,
      sub1: urlFilters.sub1,
      sub2: urlFilters.sub2,
    }))
  }, [searchParams])

  useEffect(() => {
    if (session?.seasonId) {
      loadFavorites()
      loadCart()
      loadProductsByGroup()
    }
  }, [session?.seasonId, sort, filters])

  const loadProductsByGroup = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.append("sort", sort)
      params.append("pageSize", "20")

      // Filtreleri parametrelere ekle
      if (filters.productGroup.length > 0) {
        params.append("productGroup", filters.productGroup.join(","))
      }
      if (filters.gender.length > 0) {
        params.append("gender", filters.gender.join(","))
      }
      if (filters.division.length > 0) {
        params.append("division", filters.division.join(","))
      }
      if (filters.sub1.length > 0) {
        params.append("sub1", filters.sub1.join(","))
      }
      if (filters.sub2.length > 0) {
        params.append("sub2", filters.sub2.join(","))
      }
      if (filters.collectionName.length > 0) {
        params.append("collectionName", filters.collectionName.join(","))
      }
      if (filters.productName.length > 0) {
        params.append("productName", filters.productName[0])
      }
      if (filters.color.length > 0) {
        params.append("color", filters.color.join(","))
      }

      const response = await fetch(`/api/customer/products/by-group?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        setGroupsData(data.groups || [])

        // Available options'ı hesapla (tüm gruplardaki ürünlerden)
        calculateAvailableOptions(data.groups || [])
      }
    } catch (error) {
      console.error("Grup bazlı ürün yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const calculateAvailableOptions = (groups: GroupData[]) => {
    const allProducts = groups.flatMap((group) => group.products)

    const productGroups = new Set<string>()
    const genders = new Set<string>()
    const divisions = new Set<string>()
    const sub1s = new Set<string>()
    const sub2s = new Set<string>()
    const collectionNames = new Set<string>()
    const colors = new Set<string>()

    allProducts.forEach((product) => {
      if (product.productGroup) productGroups.add(product.productGroup)
      if (product.gender) genders.add(product.gender)
      if (product.division) divisions.add(product.division)
      if (product.sub1) sub1s.add(product.sub1)
      if (product.sub2) sub2s.add(product.sub2)
      if (product.collectionName) collectionNames.add(product.collectionName)
      if (product.colorDescription) colors.add(product.colorDescription)
    })

    setAvailableOptions({
      productGroup: Array.from(productGroups).sort(),
      gender: Array.from(genders).sort(),
      division: Array.from(divisions).sort(),
      sub1: Array.from(sub1s).sort(),
      sub2: Array.from(sub2s).sort(),
      collectionName: Array.from(collectionNames).sort(),
      color: Array.from(colors).sort(),
    })
  }

  const loadFavorites = async () => {
    try {
      const response = await fetch("/api/customer/favorites")
      if (response.ok) {
        const data = await response.json()
        // API artık { grouped: {...}, total: ... } formatında döndürüyor
        const favoriteIds = new Set<string>()
        if (data.grouped) {
          Object.values(data.grouped).forEach((products: any[]) => {
            products.forEach((favorite: any) => {
              favoriteIds.add(favorite.productId)
            })
          })
        }
        setFavorites(favoriteIds)
      }
    } catch (error) {
      console.error("Favori yükleme hatası:", error)
    }
  }

  const loadCart = async () => {
    try {
      const response = await fetch("/api/customer/cart")
      if (response.ok) {
        const cart = await response.json()
        const cartMap = new Map<string, "user" | "sales">()
        cart.items?.forEach((item: any) => {
          cartMap.set(item.productId, item.addedBy)
        })
        setCartItems(cartMap)
      }
    } catch (error) {
      console.error("Sepet yükleme hatası:", error)
    }
  }

  const handleFavoriteToggle = async (productId: string, isFavorite: boolean) => {
    try {
      if (isFavorite) {
        // Favoriden çıkar
        await fetch(`/api/customer/favorites/${productId}`, { method: "DELETE" })
        setFavorites((prev) => {
          const newSet = new Set(prev)
          newSet.delete(productId)
          return newSet
        })
      } else {
        // Favoriye ekle
        await fetch("/api/customer/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        })
        setFavorites((prev) => new Set(prev).add(productId))
      }
    } catch (error) {
      console.error("Favori işlemi hatası:", error)
    }
  }

  return (
    <div>
      {/* Banner Bölümü - En üstte */}
      <BannerSection />

      {/* Ana İçerik */}
      <div className="lg:grid lg:grid-cols-4 lg:gap-6">
        {/* Sol Taraf: Filtreler */}
        <div className="lg:col-span-1 mb-6 lg:mb-0">
          <ProductFilters
            onFilterChange={setFilters}
            availableOptions={availableOptions}
          />
        </div>

        {/* Sağ Taraf: Ürün Listesi */}
        <div className="lg:col-span-3 space-y-8">
          {/* Sıralama (sağ üst) */}
          <div className="flex justify-end">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "asc" | "desc")}
              className="px-4 py-2 border rounded-md"
            >
              <option value="asc">Fiyat: Düşükten Yükseğe</option>
              <option value="desc">Fiyat: Yüksekten Düşüğe</option>
            </select>
          </div>

          {/* Grup Bazlı Ürün Listesi */}
          {loading ? (
            <div className="text-center py-12">Yükleniyor...</div>
          ) : groupsData.length === 0 ? (
            <div className="text-center py-12 text-gray-500">Ürün bulunamadı</div>
          ) : (
            groupsData.map((groupData) => (
              <ProductGroupSection
                key={groupData.group.id}
                group={groupData.group}
                products={groupData.products}
                favorites={favorites}
                cartItems={cartItems}
                onFavoriteToggle={handleFavoriteToggle}
                onCartUpdate={() => {
                  loadCart()
                  loadFavorites()
                }}
                pageSize={20}
              />
            ))
          )}
        </div>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  )
}
