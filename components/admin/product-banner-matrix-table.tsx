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
}

export default function ProductBannerMatrixTable({
  banners,
  products: initialProducts,
  onUpdate,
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

  useEffect(() => {
    applyFilters()
  }, [products, filters, sortConfig])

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
        } else if (key === "productGroup") {
          filtered = filtered.filter((p) => p.productGroup === value)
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
        } else if (sortConfig.column === "productGroup") {
          aVal = a.productGroup
          bVal = b.productGroup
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

      const validateData = await validateResponse.json()

      if (!validateResponse.ok) {
        alert(validateData.error || "Validasyon hatası")
        return
      }

      // Hata varsa göster ve dur
      if (validateData.errors && validateData.errors.length > 0) {
        setPreview({ errors: validateData.errors, updates: null })
        setShowPreview(true)
        return
      }

      // Hata yoksa otomatik kaydet
      // Tüm güncellemeleri topla
      const buffer = await file.arrayBuffer()
      const XLSX = await import("xlsx")
      const workbook = XLSX.read(buffer, { type: "buffer" })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      // Başlık satırını atla
      const rawData = XLSX.utils.sheet_to_json(worksheet, { 
        header: 1,
        defval: "",
      }) as any[]
      
      if (rawData.length === 0) {
        alert("Excel dosyası boş")
        return
      }
      
      const headers = rawData[0] as string[]
      const data = rawData.slice(1).map((row: any[]) => {
        const rowObj: any = {}
        headers.forEach((header: string, index: number) => {
          if (header) {
            rowObj[header] = row[index] || ""
          }
        })
        return rowObj
      })

      const bannersResponse = await fetch("/api/admin/design/banners")
      const bannersData = await bannersResponse.json()
      const activeBanners = bannersData.filter((b: Banner) => b.isActive)

      const productCodes = data.map((row) => {
        const productCode = row["Ürün Kodu"] || row["Product Code"]
        return productCode?.toString().trim()
      }).filter(Boolean)

      const productsResponse = await fetch(`/api/products?codes=${productCodes.join(",")}`)
      const productsData = await productsResponse.json()
      const productMap = new Map<string, string>()
      productsData.forEach((p: any) => {
        productMap.set(p.code, p.id)
      })

      const allUpdates: { productId: string; bannerId: string; value: boolean }[] = []

      data.forEach((row) => {
        const productCode = (row["Ürün Kodu"] || row["Product Code"])?.toString().trim()
        
        // Başlık satırını atla
        if (!productCode || productCode.toLowerCase() === "ürün kodu" || productCode.toLowerCase() === "product code") {
          return
        }
        
        const productId = productMap.get(productCode)
        if (productId) {
          activeBanners.forEach((banner: Banner) => {
            const value = row[banner.name]
            const isIncluded = value === 1 || value === "1" || value === true || value === "X" || value === "x"
            allUpdates.push({
              productId,
              bannerId: banner.id,
              value: isIncluded,
            })
          })
        }
      })

      // Toplu güncelleme yap
      const updateResponse = await fetch("/api/admin/design/product-banner-matrix/bulk", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates: allUpdates }),
      })

      if (updateResponse.ok) {
        const updateData = await updateResponse.json()
        alert(`Güncellemeler başarıyla kaydedildi! (${updateData.successCount} başarılı)`)
        // Sayfayı yenile
        window.location.reload()
      } else {
        const errorData = await updateResponse.json()
        alert(errorData.error || "Güncelleme sırasında bir hata oluştu")
      }
    } catch (error) {
      console.error("Excel yükleme hatası:", error)
      alert("Excel yükleme sırasında bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  // Unique değerler için filtre seçenekleri
  const productGroups = Array.from(new Set(products.map((p) => p.productGroup).filter(Boolean)))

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

      {/* Hata Gösterimi */}
      {showPreview && preview && preview.errors && preview.errors.length > 0 && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg mb-4">
          <h3 className="font-semibold text-red-800 mb-2">Hatalı Satırlar:</h3>
          <ul className="list-disc list-inside space-y-1 text-sm text-red-700">
            {preview.errors.map((error: any, index: number) => (
              <li key={index}>
                Satır {error.row}: {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tablo */}
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full min-w-max">
          <thead className="bg-gray-50 sticky top-0">
            {/* Başlık Satırı */}
            <tr>
              {banners.map((banner) => (
                <th
                  key={banner.id}
                  className="px-4 py-2 text-left text-sm font-semibold border-b min-w-[120px]"
                >
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSort(`banner_${banner.id}`)}
                      className="flex items-center gap-1 hover:text-blue-600"
                    >
                      {banner.name}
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
              <th className="px-4 py-2 text-left text-sm font-semibold border-b min-w-[120px]">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSort("productGroup")}
                    className="flex items-center gap-1 hover:text-blue-600"
                  >
                    Product Group
                    {getSortIcon("productGroup")}
                  </button>
                </div>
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
              <th className="px-4 py-2 border-b bg-gray-50">
                <select
                  value={filters.productGroup || "Tümü"}
                  onChange={(e) =>
                    setFilters({ ...filters, productGroup: e.target.value })
                  }
                  className="w-full text-xs border rounded px-2 py-1"
                >
                  <option value="Tümü">Tümü</option>
                  {productGroups.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((product) => (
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
                <td className="px-4 py-2 text-sm">{product.productGroup || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredProducts.length === 0 && (
        <div className="text-center py-8 text-gray-500">Ürün bulunamadı</div>
      )}
    </div>
  )
}
