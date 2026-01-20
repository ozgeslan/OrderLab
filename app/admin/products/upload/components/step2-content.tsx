"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, X, CheckCircle } from "lucide-react"
import { MultiSelect } from "@/components/ui/multi-select"

interface PreviewRow {
  row: number
  productCode: string
  name: string
  isValid: boolean
  error: string | null
}

interface Prerequisites {
  featureDictionary: { completed: boolean; count: number; message: string }
  segments: { completed: boolean; count: number; message: string }
  ranges: { completed: boolean; count: number; message: string }
  assortments: { completed: boolean; count: number; message: string }
  sizeMappings: { completed: boolean; count: number; message: string }
  allCompleted: boolean
}

interface Step2ContentProps {
  prerequisites: Prerequisites
}

interface SavedProduct {
  code: string
  name: string
  brand?: string | null
  styleCode?: string | null
  colorCode?: string | null
  colorDescription?: string | null
  modelName?: string | null
  collectionName?: string | null
  productGroup?: string | null
  gender?: string | null
  division?: string | null
  subCategory?: string | null
  productTypeL1?: string | null
  productTypeL2?: string | null
  productTypeL3?: string | null
  fitType?: string | null
  sub1?: string | null
  sub2?: string | null
  waterproofing?: string | null
  heelHeight?: string | null
  carbonPlate?: string | null
  pronationType?: string | null
  cushioning?: string | null
  pace?: string | null
  distance?: string | null
  surface?: string | null
  runner?: string | null
  wtw?: string | null
  drop?: string | null
  recommendedAssortment?: string | null
  segment?: string | null
  range?: string | null
  psfDoviz?: string | null
  psfTry?: string | null
  marketingLevel?: string | null
  status?: string | null
}

export default function Step2Content({ prerequisites }: Step2ContentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([])
  const [savedProducts, setSavedProducts] = useState<SavedProduct[]>([])
  const [showSavedProducts, setShowSavedProducts] = useState(false)
  
  // Column filters - using MultiSelect (dropdown) filters
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>({})
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(50)
  
  // Helper function to get unique values for a column
  const getUniqueValues = (key: string): string[] => {
    const values = new Set<string>()
    savedProducts.forEach((product: SavedProduct) => {
      const value = (product as any)[key]
      if (value !== null && value !== undefined && value !== "") {
        values.add(value.toString())
      }
    })
    return Array.from(values).sort()
  }

  // Sayfa yüklendiğinde son yüklenen ürünleri yükle
  const loadLastUploadedProducts = async () => {
    try {
      const response = await fetch("/api/products/upload/step2/last-uploaded")
      if (response.ok) {
        const data = await response.json()
        if (data.savedProducts && data.savedProducts.length > 0) {
          setSavedProducts(data.savedProducts)
          setShowSavedProducts(true)
        }
      }
    } catch (error) {
      console.error("Son yüklenen ürünler yüklenirken hata:", error)
    }
  }

  // Sayfa yüklendiğinde son yüklenen ürünleri yükle
  useEffect(() => {
    loadLastUploadedProducts()
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setPreview([])
      setShowPreview(false)
      setErrors([])
      setValidating(false)
      setUploading(false)
      setSavedProducts([])
      setShowSavedProducts(false)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setPreview([])
    setShowPreview(false)
    setErrors([])
    setSavedProducts([])
    setShowSavedProducts(false)
    const fileInput = document.getElementById("file-upload-step2") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch(`/api/products/upload/step2/template`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "product_list_template.xlsx"
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert("Şablon indirilirken bir hata oluştu")
      }
    } catch (error) {
      alert("Şablon indirilirken bir hata oluştu")
    }
  }

  const handleValidate = async () => {
    if (!file) return

    setValidating(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      // seasonId API'de opsiyonel, eğer yoksa ilk aktif sezon kullanılacak
      const response = await fetch(`/api/products/upload/step2/validate`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setErrors(data.errors || [])
        setPreview(data.preview || [])
        setShowPreview(true)
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(errorData.error || "Validasyon sırasında bir hata oluştu")
      }
    } catch (error) {
      alert("Validasyon sırasında bir hata oluştu")
    } finally {
      setValidating(false)
    }
  }

  const handleUpload = async () => {
    if (!file) {
      alert("Lütfen önce bir dosya seçin")
      return
    }

    if (!showPreview || preview.length === 0) {
      alert("Lütfen önce 'Önizleme Göster' butonuna tıklayarak dosyayı doğrulayın")
      return
    }

    const validCount = preview.filter((row) => row.isValid).length
    if (validCount === 0) {
      alert("Yüklenecek geçerli satır bulunamadı. Lütfen dosyanızı kontrol edin.")
      return
    }

    // Hatalı satırlar varsa onay iste
    if (errors.length > 0) {
      const confirmMessage = `Dosyada ${errors.length} hatalı satır var. Sadece geçerli ${validCount} satır kaydedilecek. Devam etmek istiyor musunuz?`
      if (!confirm(confirmMessage)) {
        return
      }
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      // seasonId şimdilik session'dan gelecek, login ekranına sezon seçimi eklendiğinde oradan alınacak
      // Şimdilik boş gönderiyoruz, API opsiyonel yapılacak
      const response = await fetch(`/api/products/upload/step2`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        if (data.errors && data.errors.length > 0) {
          alert(`${data.savedCount} adet ürün başarıyla yüklendi. ${data.errorCount} adet hatalı satır atlandı.`)
        } else {
          alert(`${data.savedCount} adet ürün başarıyla yüklendi!`)
        }
        // Yüklenen ürünleri göster
        if (data.savedProducts && data.savedProducts.length > 0) {
          setSavedProducts(data.savedProducts)
          setShowSavedProducts(true)
        }
        // Reset
        setFile(null)
        setPreview([])
        setShowPreview(false)
        setErrors([])
        const fileInput = document.getElementById("file-upload-step2") as HTMLInputElement
        if (fileInput) {
          fileInput.value = ""
        }
      } else {
        const error = await response.json()
        alert(`Hata: ${error.error || "Dosya yüklenirken bir hata oluştu"}`)
      }
    } catch (error) {
      alert("Dosya yüklenirken bir hata oluştu")
    } finally {
      setUploading(false)
    }
  }

  const validCount = preview.filter((p) => p.isValid).length
  const invalidCount = preview.filter((p) => !p.isValid).length
  const isDisabled = !prerequisites.allCompleted

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ürün Listesi Yükleme</CardTitle>
        <CardDescription>
          Ürün listesini Excel ile yükleyin. PSF Döviz formatı: "100 Dolar", "100 Euro" veya "100 Sterlin" olmalıdır.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isDisabled && (
          <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-md text-yellow-800 text-sm">
            Ön koşullar tamamlanmadan ürün listesi yüklenemez. Lütfen Step 1'e dönerek eksik tanımları yükleyin.
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-4">
            <label
              htmlFor="file-upload-step2"
              className={`flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md ${
                isDisabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-gray-50"
              }`}
            >
              <Upload className="w-4 h-4" />
              Dosya Seç
            </label>
            <input
              id="file-upload-step2"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              disabled={isDisabled}
              className="hidden"
            />
            {file && (
              <>
                <span className="text-sm text-gray-600">{file.name}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRemoveFile}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <X className="w-4 h-4 mr-1" />
                  Sil
                </Button>
              </>
            )}
          </div>
          <button
            onClick={handleDownloadTemplate}
            disabled={isDisabled}
            className={`text-sm text-left ${
              isDisabled
                ? "text-gray-400 cursor-not-allowed"
                : "text-blue-600 hover:text-blue-800 underline"
            }`}
          >
            Örnek şablon için tıklayınız.
          </button>
        </div>

        {file && (
          <div className="flex gap-3">
            <Button
              onClick={handleValidate}
              disabled={validating || isDisabled}
              className="w-full sm:w-auto"
            >
              {validating ? "Önizleme yükleniyor..." : "Önizleme Göster"}
            </Button>
            {showPreview && (
              <Button
                onClick={handleUpload}
                disabled={uploading || validCount === 0 || isDisabled}
                className="w-full sm:w-auto bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                {uploading ? "Kaydediliyor..." : `Kaydet (${validCount} geçerli)`}
              </Button>
            )}
          </div>
        )}

        {showPreview && preview.length > 0 && (
          <div className="mt-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Önizleme</h3>
              <div className="flex gap-4 text-sm">
                <span className="text-green-600 font-medium">Geçerli: {validCount}</span>
                <span className="text-red-600 font-medium">Hatalı: {invalidCount}</span>
              </div>
            </div>
            <div className="overflow-x-auto border rounded-md">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left p-2 border-b">Satır</th>
                    <th className="text-left p-2 border-b">Product Code</th>
                    <th className="text-left p-2 border-b">Name</th>
                    <th className="text-left p-2 border-b">Durum</th>
                    <th className="text-left p-2 border-b">Hata</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row, index) => (
                    <tr
                      key={index}
                      className={`border-b ${
                        row.isValid ? "bg-green-50 hover:bg-green-100" : "bg-red-50 hover:bg-red-100"
                      }`}
                    >
                      <td className="p-2">{row.row}</td>
                      <td className="p-2">{row.productCode}</td>
                      <td className="p-2">{row.name}</td>
                      <td className="p-2">
                        {row.isValid ? (
                          <span className="text-green-600 font-medium">✓ Geçerli</span>
                        ) : (
                          <span className="text-red-600 font-medium">✗ Hatalı</span>
                        )}
                      </td>
                      <td className="p-2 text-red-600">{row.error || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Yüklenen Ürünler Listesi */}
        {showSavedProducts && savedProducts.length > 0 && (() => {
          // Filtered products
          const getFilteredProducts = () => {
            return savedProducts.filter((product) => {
            const matchesFilter = (key: string, value: any) => {
              const filterValues = columnFilters[key]
              if (!filterValues || filterValues.length === 0) return true
              const strValue = (value || "-").toString()
              return filterValues.includes(strValue)
            }
            
            return (
              matchesFilter("code", product.code) &&
              matchesFilter("name", product.name) &&
              matchesFilter("brand", product.brand) &&
              matchesFilter("styleCode", product.styleCode) &&
              matchesFilter("colorCode", product.colorCode) &&
              matchesFilter("colorDescription", product.colorDescription) &&
              matchesFilter("modelName", product.modelName) &&
              matchesFilter("collectionName", product.collectionName) &&
              matchesFilter("productGroup", product.productGroup) &&
              matchesFilter("gender", product.gender) &&
              matchesFilter("division", product.division) &&
              matchesFilter("subCategory", product.subCategory) &&
              matchesFilter("productTypeL1", product.productTypeL1) &&
              matchesFilter("productTypeL2", product.productTypeL2) &&
              matchesFilter("productTypeL3", product.productTypeL3) &&
              matchesFilter("fitType", product.fitType) &&
              matchesFilter("sub1", product.sub1) &&
              matchesFilter("sub2", product.sub2) &&
              matchesFilter("waterproofing", product.waterproofing) &&
              matchesFilter("heelHeight", product.heelHeight) &&
              matchesFilter("carbonPlate", product.carbonPlate) &&
              matchesFilter("pronationType", product.pronationType) &&
              matchesFilter("cushioning", product.cushioning) &&
              matchesFilter("pace", product.pace) &&
              matchesFilter("distance", product.distance) &&
              matchesFilter("surface", product.surface) &&
              matchesFilter("runner", product.runner) &&
              matchesFilter("wtw", product.wtw) &&
              matchesFilter("drop", product.drop) &&
              matchesFilter("recommendedAssortment", product.recommendedAssortment) &&
              matchesFilter("segment", product.segment) &&
              matchesFilter("range", product.range) &&
              matchesFilter("psfDoviz", product.psfDoviz) &&
              matchesFilter("psfTry", product.psfTry) &&
              matchesFilter("marketingLevel", product.marketingLevel) &&
              matchesFilter("status", product.status)
            )
          })
          }

          const filteredProducts = getFilteredProducts()

          // Pagination calculations
          const totalPages = Math.ceil(filteredProducts.length / itemsPerPage)
          const startIndex = (currentPage - 1) * itemsPerPage
          const endIndex = startIndex + itemsPerPage
          const paginatedProducts = filteredProducts.slice(startIndex, endIndex)

          // Reset to page 1 when filters change
          if (currentPage > totalPages && totalPages > 0) {
            setCurrentPage(1)
          }

          return (
            <div className="mt-6 w-full overflow-hidden">
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h3 className="text-lg font-semibold">Yüklenen Ürünler</h3>
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Sayfa başına:</span>
                    <select
                      value={itemsPerPage}
                      onChange={(e) => {
                        setItemsPerPage(Number(e.target.value))
                        setCurrentPage(1)
                      }}
                      className="px-2 py-1 border rounded text-sm"
                    >
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={200}>200</option>
                    </select>
                  </div>
                  <div className="text-sm text-gray-700 bg-green-50 px-3 py-1.5 rounded-md border border-green-200">
                    <span className="font-semibold text-green-700">
                      Toplam: {filteredProducts.length.toLocaleString('tr-TR')} adet
                    </span>
                    {filteredProducts.length !== savedProducts.length && (
                      <span className="text-gray-500 ml-2">
                        (Filtrelenmiş: {savedProducts.length.toLocaleString('tr-TR')} adet)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            <div 
              className="w-full border rounded-md max-h-96 overflow-auto"
              style={{ 
                maxWidth: 'calc(100vw - 20rem)', // Sidebar (16rem) + padding (4rem)
                position: 'relative'
              }}
            >
              <table className="w-full text-sm" style={{ minWidth: 'max-content' }}>
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Sıra</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Product Code</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Image</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Name</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Brand</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Style Code</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Color Code</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Color Desc</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Model Name</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Collection</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Product Group</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Gender</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Division</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Sub-Category</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Type L1</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Type L2</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Type L3</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Fit Type</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">SUB1</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">SUB2</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Waterproofing</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Heel Height</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Carbon Plate</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Pronation Type</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Cushioning</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Pace</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Distance</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Surface</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Runner</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">WTW</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">DROP</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Önerilen Asorti</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Segment</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Aralık</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">PSF Döviz</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">PSF TRY</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Marketing</th>
                    <th className="text-left p-2 border-b whitespace-nowrap bg-gray-50">Status</th>
                  </tr>
                  <tr className="bg-gray-100">
                    <th className="text-left p-1 border-b"></th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("code")}
                        selected={columnFilters.code || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, code: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b"></th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("name")}
                        selected={columnFilters.name || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, name: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("brand")}
                        selected={columnFilters.brand || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, brand: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("styleCode")}
                        selected={columnFilters.styleCode || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, styleCode: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("colorCode")}
                        selected={columnFilters.colorCode || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, colorCode: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("colorDescription")}
                        selected={columnFilters.colorDescription || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, colorDescription: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("modelName")}
                        selected={columnFilters.modelName || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, modelName: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("collectionName")}
                        selected={columnFilters.collectionName || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, collectionName: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("productGroup")}
                        selected={columnFilters.productGroup || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, productGroup: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("gender")}
                        selected={columnFilters.gender || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, gender: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("division")}
                        selected={columnFilters.division || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, division: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("subCategory")}
                        selected={columnFilters.subCategory || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, subCategory: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("productTypeL1")}
                        selected={columnFilters.productTypeL1 || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, productTypeL1: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("productTypeL2")}
                        selected={columnFilters.productTypeL2 || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, productTypeL2: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("productTypeL3")}
                        selected={columnFilters.productTypeL3 || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, productTypeL3: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("fitType")}
                        selected={columnFilters.fitType || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, fitType: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("sub1")}
                        selected={columnFilters.sub1 || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, sub1: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("sub2")}
                        selected={columnFilters.sub2 || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, sub2: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("waterproofing")}
                        selected={columnFilters.waterproofing || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, waterproofing: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("heelHeight")}
                        selected={columnFilters.heelHeight || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, heelHeight: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("carbonPlate")}
                        selected={columnFilters.carbonPlate || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, carbonPlate: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("pronationType")}
                        selected={columnFilters.pronationType || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, pronationType: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("cushioning")}
                        selected={columnFilters.cushioning || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, cushioning: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("pace")}
                        selected={columnFilters.pace || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, pace: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("distance")}
                        selected={columnFilters.distance || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, distance: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("surface")}
                        selected={columnFilters.surface || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, surface: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("runner")}
                        selected={columnFilters.runner || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, runner: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("wtw")}
                        selected={columnFilters.wtw || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, wtw: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("drop")}
                        selected={columnFilters.drop || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, drop: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("recommendedAssortment")}
                        selected={columnFilters.recommendedAssortment || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, recommendedAssortment: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("segment")}
                        selected={columnFilters.segment || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, segment: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("range")}
                        selected={columnFilters.range || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, range: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("psfDoviz")}
                        selected={columnFilters.psfDoviz || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, psfDoviz: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("psfTry")}
                        selected={columnFilters.psfTry || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, psfTry: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("marketingLevel")}
                        selected={columnFilters.marketingLevel || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, marketingLevel: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                    <th className="text-left p-1 border-b">
                      <MultiSelect
                        options={getUniqueValues("status")}
                        selected={columnFilters.status || []}
                        onChange={(values) => setColumnFilters({ ...columnFilters, status: values })}
                        placeholder="Filtrele..."
                        className="w-full text-xs"
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedProducts.map((product, index) => (
                    <tr
                      key={`${product.code}-${index}`}
                      className="border-b hover:bg-gray-50"
                    >
                      <td className="p-2">{startIndex + index + 1}</td>
                      <td className="p-2 font-medium whitespace-nowrap">{product.code}</td>
                      <td className="p-2">
                        <img
                          src={`/api/products/${product.code}/image?t=${Date.now()}`}
                          alt={product.code}
                          className="w-16 h-16 object-cover rounded"
                          onError={(e) => {
                            ;(e.target as HTMLImageElement).style.display = "none"
                          }}
                        />
                      </td>
                      <td className="p-2 whitespace-nowrap">{product.name || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.brand || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.styleCode || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.colorCode || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.colorDescription || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.modelName || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.collectionName || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.productGroup || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.gender || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.division || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.subCategory || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.productTypeL1 || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.productTypeL2 || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.productTypeL3 || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.fitType || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.sub1 || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.sub2 || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.waterproofing || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.heelHeight || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.carbonPlate || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.pronationType || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.cushioning || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.pace || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.distance || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.surface || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.runner || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.wtw || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.drop || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.recommendedAssortment || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.segment || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.range || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.psfDoviz || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.psfTry || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.marketingLevel || "-"}</td>
                      <td className="p-2 whitespace-nowrap">{product.status || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-sm text-gray-600">
                  {startIndex + 1} - {Math.min(endIndex, filteredProducts.length)} arası, toplam {filteredProducts.length.toLocaleString('tr-TR')} kayıt
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                  >
                    İlk
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                  >
                    Önceki
                  </Button>
                  
                  {/* Page Numbers */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum: number
                      if (totalPages <= 5) {
                        pageNum = i + 1
                      } else if (currentPage <= 3) {
                        pageNum = i + 1
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i
                      } else {
                        pageNum = currentPage - 2 + i
                      }
                      
                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => setCurrentPage(pageNum)}
                          className="min-w-[2.5rem]"
                        >
                          {pageNum}
                        </Button>
                      )
                    })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Sonraki
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                  >
                    Son
                  </Button>
                </div>
              </div>
            )}
          </div>
          )
        })()}
      </CardContent>
    </Card>
  )
}
