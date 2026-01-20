"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Download, Upload, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react"
import Image from "next/image"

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

interface ProductBannerMatrixTableProps {
  banners: Banner[]
  products: ProductRow[]
  onUpdate: (updates: { productId: string; bannerId: string; value: boolean }[]) => Promise<void>
  onRefresh?: () => void
}

export default function ProductBannerMatrixTable({
  banners,
  products: initialProducts,
  onUpdate,
  onRefresh,
}: ProductBannerMatrixTableProps) {
  const [products, setProducts] = useState<ProductRow[]>(initialProducts)
  const [filteredProducts, setFilteredProducts] = useState<ProductRow[]>(initialProducts)
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [sortConfig, setSortConfig] = useState<{ column: string; direction: "asc" | "desc" } | null>(null)
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<any>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [selectedGroups, setSelectedGroups] = useState<Set<string>>(new Set(banners.map(b => b.id))) // Tüm gruplar varsayılan olarak seçili

  // initialProducts değiştiğinde products state'ini güncelle
  useEffect(() => {
    setProducts(initialProducts)
    setFilteredProducts(initialProducts)
  }, [initialProducts])

  // banners değiştiğinde selectedGroups state'ini güncelle
  useEffect(() => {
    setSelectedGroups(new Set(banners.map(b => b.id)))
  }, [banners])

  useEffect(() => {
    applyFilters()
  }, [products, filters, sortConfig, selectedGroups])

  const applyFilters = () => {
    let filtered = [...products]

    // Filtreleme
    Object.entries(filters).forEach(([key, value]) => {
      if (value && value !== "Tümü") {
        if (key === "productCode") {
          filtered = filtered.filter((p) =>
            p.productCode.toLowerCase().includes(value.toLowerCase())
          )
        } else if (key === "styleCode") {
          filtered = filtered.filter((p) =>
            p.styleCode.toLowerCase().includes(value.toLowerCase())
          )
        } else if (key.startsWith("banner_")) {
          const bannerId = key.replace("banner_", "")
          const isIncluded = value === "1"
          filtered = filtered.filter((p) => p.banners[bannerId] === isIncluded)
        }
      }
    })

    // Sıralama
    if (sortConfig) {
      filtered.sort((a, b) => {
        let aVal: any
        let bVal: any

        if (sortConfig.column === "productCode") {
          aVal = a.productCode
          bVal = b.productCode
        } else if (sortConfig.column === "styleCode") {
          aVal = a.styleCode
          bVal = b.styleCode
        } else if (sortConfig.column.startsWith("banner_")) {
          const bannerId = sortConfig.column.replace("banner_", "")
          aVal = a.banners[bannerId] ? 1 : 0
          bVal = b.banners[bannerId] ? 1 : 0
        } else {
          return 0
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1
        return 0
      })
    }

    setFilteredProducts(filtered)
  }

  const handleSort = (column: string) => {
    if (sortConfig?.column === column) {
      if (sortConfig.direction === "asc") {
        setSortConfig({ column, direction: "desc" })
      } else {
        setSortConfig(null)
      }
    } else {
      setSortConfig({ column, direction: "asc" })
    }
  }

  const handleCheckboxChange = async (productId: string, bannerId: string, checked: boolean) => {
    // Optimistic update
    setProducts((prev) =>
      prev.map((p) =>
        p.productId === productId
          ? { ...p, banners: { ...p.banners, [bannerId]: checked } }
          : p
      )
    )

    // API'ye gönder
    try {
      await onUpdate([{ productId, bannerId, value: checked }])
    } catch (error) {
      // Hata durumunda geri al
      setProducts((prev) =>
        prev.map((p) =>
          p.productId === productId
            ? { ...p, banners: { ...p.banners, [bannerId]: !checked } }
            : p
        )
      )
    }
  }

  const handleSelectAll = (bannerId: string, checked: boolean) => {
    const updates = filteredProducts.map((p) => ({
      productId: p.productId,
      bannerId,
      value: checked,
    }))

    // Optimistic update
    setProducts((prev) =>
      prev.map((p) => {
        const filtered = filteredProducts.find((fp) => fp.productId === p.productId)
        if (filtered) {
          return { ...p, banners: { ...p.banners, [bannerId]: checked } }
        }
        return p
      })
    )

    // API'ye gönder
    onUpdate(updates).catch(() => {
      // Hata durumunda geri al
      setProducts((prev) =>
        prev.map((p) => {
          const filtered = filteredProducts.find((fp) => fp.productId === p.productId)
          if (filtered) {
            return { ...p, banners: { ...p.banners, [bannerId]: !checked } }
          }
          return p
        })
      )
    })
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/admin/design/product-banner-matrix/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "urun-banner-sablon.xlsx"
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (error) {
      console.error("Şablon indirme hatası:", error)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setPreview(null)
      setShowPreview(false)
    }
  }

  const handleUploadExcel = async () => {
    if (!file) return

    setLoading(true)
    setPreview(null)
    setShowPreview(false)
    
    try {
      const formData = new FormData()
      formData.append("file", file)

      // Validasyon yap
      const validateResponse = await fetch("/api/admin/design/product-banner-matrix/bulk", {
        method: "POST",
        body: formData,
      })

      let validateData: any = {}
      try {
        const responseText = await validateResponse.text()
        if (responseText) {
          validateData = JSON.parse(responseText)
        }
      } catch (parseError) {
        console.error("JSON parse hatası:", parseError)
        alert("Validasyon yanıtı parse edilemedi")
        return
      }

      if (!validateResponse.ok) {
        alert(validateData.error || "Validasyon hatası")
        return
      }

      // Validasyon sonrası direkt kaydetme yapılıyor (backend'de)
      // Backend hatasız satırları otomatik kaydediyor
      const errorCount = validateData.errors ? validateData.errors.length : 0
      const successCount = validateData.successCount || 0
      const processedRows = validateData.processedRows || 0
      
      const message = errorCount > 0
        ? `${successCount} satır başarıyla kaydedildi. ${errorCount} satır hatalı olduğu için atlandı.`
        : `${successCount} satır başarıyla kaydedildi!`
      
      alert(message)
      // Parent component'teki loadMatrix fonksiyonunu çağır
      if (onRefresh) {
        onRefresh()
      } else {
        // Fallback: sayfayı yenile
        window.location.reload()
      }
    } catch (error) {
      console.error("Excel yükleme hatası:", error)
      alert("Excel yükleme sırasında bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const getSortIcon = (column: string) => {
    if (sortConfig?.column !== column) {
      return <ArrowUpDown className="w-4 h-4" />
    }
    return sortConfig.direction === "asc" ? (
      <ArrowUp className="w-4 h-4" />
    ) : (
      <ArrowDown className="w-4 h-4" />
    )
  }

  // Seçilen gruplara göre filtreleme
  // TÜM ürünleri göster - kullanıcı ürünleri görüp gruplara atayabilmeli
  const getProductsForSelectedGroups = () => {
    // Tüm ürünleri göster, grup seçimi sadece hangi grup sütunlarının görüneceğini belirler
    return filteredProducts
  }

  const productsForSelectedGroups = getProductsForSelectedGroups()

  return (
    <div className="space-y-4">
      {/* Excel Yükleme Butonları */}
      <div className="flex gap-2">
        <Button onClick={handleDownloadTemplate} variant="outline" className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          Şablon İndir
        </Button>
        <div className="flex gap-2">
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
            id="excel-upload"
          />
          <Button
            onClick={() => document.getElementById("excel-upload")?.click()}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Excel Yükle
          </Button>
          {file && (
            <Button onClick={handleUploadExcel} disabled={loading}>
              {loading ? "Yükleniyor..." : "Excel Yükle ve Kaydet"}
            </Button>
          )}
        </div>
      </div>


      {/* Tablo */}
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full min-w-max">
          <thead className="bg-gray-50 sticky top-0">
            {/* Başlık Satırı */}
            <tr>
              {banners.map((banner, index) => (
                  <th
                    key={banner.id}
                    className="px-4 py-2 text-left text-sm font-semibold border-b min-w-[120px]"
                  >
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSort(`banner_${banner.id}`)}
                        className="flex items-center gap-1 hover:text-blue-600"
                      >
                        Grup {index + 1}
                        {getSortIcon(`banner_${banner.id}`)}
                      </button>
                    </div>
                  </th>
                ))}
              <th className="px-4 py-2 text-left text-sm font-semibold border-b min-w-[120px]">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSort("styleCode")}
                    className="flex items-center gap-1 hover:text-blue-600"
                  >
                    SN Kod
                    {getSortIcon("styleCode")}
                  </button>
                </div>
              </th>
              <th className="px-4 py-2 text-left text-sm font-semibold border-b min-w-[120px]">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSort("productCode")}
                    className="flex items-center gap-1 hover:text-blue-600"
                  >
                    Product Code
                    {getSortIcon("productCode")}
                  </button>
                </div>
              </th>
              <th className="px-4 py-2 text-left text-sm font-semibold border-b min-w-[100px]">
                Image
              </th>
            </tr>
            {/* Filtre Satırı */}
            <tr>
              {banners.map((banner) => (
                  <th key={banner.id} className="px-4 py-2 border-b bg-gray-50">
                    <select
                      value={filters[`banner_${banner.id}`] || "Tümü"}
                      onChange={(e) =>
                        setFilters({ ...filters, [`banner_${banner.id}`]: e.target.value })
                      }
                      className="w-full text-xs border rounded px-2 py-1"
                    >
                      <option value="Tümü">Tümü</option>
                      <option value="1">Var</option>
                      <option value="0">Yok</option>
                    </select>
                  </th>
                ))}
              <th className="px-4 py-2 border-b bg-gray-50">
                <Input
                  type="text"
                  placeholder="Filtrele..."
                  value={filters.styleCode || ""}
                  onChange={(e) => setFilters({ ...filters, styleCode: e.target.value })}
                  className="w-full text-xs h-8"
                />
              </th>
              <th className="px-4 py-2 border-b bg-gray-50">
                <Input
                  type="text"
                  placeholder="Filtrele..."
                  value={filters.productCode || ""}
                  onChange={(e) => setFilters({ ...filters, productCode: e.target.value })}
                  className="w-full text-xs h-8"
                />
              </th>
              <th className="px-4 py-2 border-b bg-gray-50"></th>
            </tr>
          </thead>
          <tbody>
            {productsForSelectedGroups.length === 0 ? (
              <tr>
                <td 
                  colSpan={banners.length + 3} 
                  className="text-center py-8 text-gray-500"
                >
                  Ürün bulunamadı
                </td>
              </tr>
            ) : (
              productsForSelectedGroups.map((product) => (
                <tr key={product.productId} className="border-b hover:bg-gray-50">
                  {banners.map((banner) => (
                      <td key={banner.id} className="px-4 py-2 text-center">
                        <Checkbox
                          checked={product.banners[banner.id] || false}
                          onCheckedChange={(checked) =>
                            handleCheckboxChange(product.productId, banner.id, checked as boolean)
                          }
                        />
                      </td>
                    ))}
                  <td className="px-4 py-2 text-sm">{product.styleCode || "-"}</td>
                  <td className="px-4 py-2 text-sm">{product.productCode}</td>
                  <td className="px-4 py-2">
                    <div className="relative w-16 h-16 border rounded overflow-hidden bg-gray-100">
                      <Image
                        src={`/api/products/${product.productCode}/image`}
                        alt={product.productCode}
                        fill
                        className="object-cover"
                        onError={(e) => {
                          ;(e.target as HTMLImageElement).style.display = "none"
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

    </div>
  )
}
