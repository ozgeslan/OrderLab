"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ChevronDown } from "lucide-react"

interface NavigationData {
  navigation: Record<
    string,
    {
      productGroups: Record<
        string,
        {
          sub1: string[]
          sub2: string[]
        }
      >
    }
  >
}

interface NavigationMenuProps {
  onFilterChange?: (filters: { gender?: string; productGroup?: string; sub1?: string; sub2?: string }) => void
}

export default function NavigationMenu({ onFilterChange }: NavigationMenuProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [navigationData, setNavigationData] = useState<NavigationData | null>(null)
  const [hoveredGender, setHoveredGender] = useState<string | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  // URL'den active gender'ı oku
  const activeGender = searchParams?.get("gender") || null

  useEffect(() => {
    loadNavigation()
  }, [])

  // Dropdown dışına tıklanınca kapat
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setHoveredGender(null)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const loadNavigation = async () => {
    try {
      const response = await fetch("/api/customer/navigation")
      if (response.ok) {
        const data = await response.json()
        setNavigationData(data)
      }
    } catch (error) {
      console.error("Navigasyon yükleme hatası:", error)
    }
  }

  const handleGenderHover = (gender: string) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }
    setHoveredGender(gender)
  }

  const handleGenderLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setHoveredGender(null)
    }, 200) // 200ms gecikme ile kapat
  }

  const handleCategoryClick = (
    gender: string,
    productGroup?: string,
    sub1?: string,
    sub2?: string
  ) => {
    setHoveredGender(null)

    // Filtreleri uygula
    const filters: { gender?: string; productGroup?: string; sub1?: string; sub2?: string } = {
      gender,
    }
    if (productGroup) filters.productGroup = productGroup
    if (sub1) filters.sub1 = sub1
    if (sub2) filters.sub2 = sub2

    // Callback ile filtreleri ilet
    if (onFilterChange) {
      onFilterChange(filters)
    }

    // URL'e query parametreleri ekle
    const params = new URLSearchParams()
    params.set("gender", gender)
    if (productGroup) params.set("productGroup", productGroup)
    if (sub1) params.set("sub1", sub1)
    if (sub2) params.set("sub2", sub2)

    router.push(`/customer?${params.toString()}`)
  }

  if (!navigationData || !navigationData.navigation) {
    return null
  }

  const genders = Object.keys(navigationData.navigation)

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-[65px] z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center gap-1" ref={dropdownRef}>
          {genders.map((gender) => {
            const isHovered = hoveredGender === gender
            const isActive = activeGender === gender
            const productGroups = navigationData.navigation[gender]?.productGroups || {}

            return (
              <div
                key={gender}
                className="relative"
                onMouseEnter={() => handleGenderHover(gender)}
                onMouseLeave={handleGenderLeave}
              >
                <button
                  className={`px-4 py-3 text-base font-bold transition-colors ${
                    isActive
                      ? "text-blue-600 border-b-2 border-blue-600"
                      : isHovered
                        ? "text-blue-600"
                        : "text-gray-700 hover:text-blue-600"
                  }`}
                  onClick={() => handleCategoryClick(gender)}
                >
                  {gender}
                  <ChevronDown
                    className={`inline-block ml-1 w-4 h-4 transition-transform ${
                      isHovered ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Dropdown Menu */}
                {isHovered && Object.keys(productGroups).length > 0 && (
                  <div className="absolute top-full left-0 mt-0 w-[800px] bg-white shadow-xl border border-gray-200 rounded-b-lg">
                    <div className="p-8">
                      <div className="grid grid-cols-3 gap-8">
                        {Object.entries(productGroups).map(([productGroup, categories]) => (
                          <div key={productGroup} className="space-y-4">
                            <button
                              onClick={() => handleCategoryClick(gender, productGroup)}
                              className="text-sm font-bold text-gray-900 hover:text-blue-600 transition-colors text-left w-full uppercase"
                            >
                              {productGroup}
                            </button>
                            <ul className="space-y-2">
                              {/* Sub1 kategorileri */}
                              {categories.sub1.length > 0 && (
                                <>
                                  {categories.sub1.map((sub1) => (
                                    <li key={sub1}>
                                      <button
                                        onClick={() => handleCategoryClick(gender, productGroup, sub1)}
                                        className="text-xs text-gray-600 hover:text-blue-600 transition-colors text-left w-full py-1"
                                      >
                                        {sub1}
                                      </button>
                                    </li>
                                  ))}
                                </>
                              )}
                              {/* Sub2 kategorileri */}
                              {categories.sub2.length > 0 && (
                                <>
                                  {categories.sub2.map((sub2) => (
                                    <li key={sub2}>
                                      <button
                                        onClick={() => handleCategoryClick(gender, productGroup, undefined, sub2)}
                                        className="text-xs text-gray-600 hover:text-blue-600 transition-colors text-left w-full py-1"
                                      >
                                        {sub2}
                                      </button>
                                    </li>
                                  ))}
                                </>
                              )}
                              {/* Eğer hiç alt kategori yoksa sadece product group'a tıklanabilir */}
                              {categories.sub1.length === 0 && categories.sub2.length === 0 && (
                                <li className="text-xs text-gray-400 italic">Alt kategori yok</li>
                              )}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
