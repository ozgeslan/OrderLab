"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { MultiSelect } from "@/components/ui/multi-select"
import { Upload, Download, X, CheckCircle, Search, ChevronDown } from "lucide-react"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface Product {
  id: string
  code: string
  name: string
  productGroup: string
  gender: string
  imageUrl: string | null
  segments: string
  segmentIds: string[]
}

interface Segment {
  id: string
  name: string
  status: string
}

interface PreviewRow {
  row: number
  productCode: string
  segment: string
  isValid: boolean
  error: string | null
}

export default function ProductSegmentsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([])
  const [segments, setSegments] = useState<Segment[]>([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [seasonId, setSeasonId] = useState<string | null>(null)

  // Excel yükleme state'leri
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [showPreview, setShowPreview] = useState(false)

  // Segment seçim state'leri (her ürün için)
  const [selectedSegments, setSelectedSegments] = useState<Record<string, string[]>>({})
  const [updating, setUpdating] = useState(false)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)

  // Tümünü seç state'i - sadece ürün seçimi için
  const [selectAll, setSelectAll] = useState(false)
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set())
  
  // Column filters
  const [filterProductCode, setFilterProductCode] = useState<string[]>([])
  const [filterProductGroup, setFilterProductGroup] = useState<string[]>([])
  const [filterGender, setFilterGender] = useState<string[]>([])
  const [filterSegment, setFilterSegment] = useState<string[]>([])

  useEffect(() => {
    loadSeason()
    loadSegments()
  }, [])

  useEffect(() => {
    if (seasonId) {
      loadProducts()
    }
  }, [seasonId])

  useEffect(() => {
    applyFilters()
  }, [products, searchTerm, filterProductCode, filterProductGroup, filterGender, filterSegment])

  const loadSeason = async () => {
    try {
      // TODO: Session'dan sezon bilgisini al (login'den gelecek)
      // Şimdilik en son oluşturulan aktif sezonu al (ürün listesi yükleme ile aynı mantık)
      const response = await fetch("/api/seasons?status=Aktif")
      if (response.ok) {
        const data = await response.json()
        if (data && data.length > 0) {
          // En son oluşturulan sezonu bul (createdAt'e göre sırala - desc)
          const sortedSeasons = [...data].sort((a: any, b: any) => {
            const dateA = new Date(a.createdAt).getTime()
            const dateB = new Date(b.createdAt).getTime()
            return dateB - dateA // Descending order (en yeni önce)
          })
          const newSeasonId = sortedSeasons[0].id
          setSeasonId(newSeasonId)
          console.log("Ürün Segment Ekranı - Sezon ID:", newSeasonId, "Sezon Adı:", sortedSeasons[0].name)
          // SeasonId set edildikten sonra ürünleri yükle
          if (newSeasonId) {
            // Kısa bir gecikme ile loadProducts'ı çağır (state güncellemesi için)
            setTimeout(() => {
              loadProducts()
            }, 100)
          }
        }
      }
    } catch (error) {
      console.error("Sezon yükleme hatası:", error)
    }
  }

  const loadProducts = async () => {
    if (!seasonId) return

    setLoading(true)
    try {
      const response = await fetch(`/api/products/segments?seasonId=${seasonId}`)
      if (response.ok) {
        const data = await response.json()
        setProducts(data.products || [])
        // Her ürün için mevcut segmentleri selectedSegments'e ekle
        const initialSelected: Record<string, string[]> = {}
        data.products.forEach((product: Product) => {
          initialSelected[product.id] = product.segmentIds || []
        })
        setSelectedSegments(initialSelected)
      }
    } catch (error) {
      console.error("Ürün listesi yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadSegments = async () => {
    try {
      const response = await fetch("/api/segments?status=Aktif")
      if (response.ok) {
        const data = await response.json()
        setSegments(data || [])
      }
    } catch (error) {
      console.error("Segment listesi yükleme hatası:", error)
    }
  }

  // Unique values for filters
  const uniqueProductCodes = [...new Set(products.map(p => p.code))].sort()
  const uniqueProductGroups = [...new Set(products.map(p => p.productGroup))].sort()
  const uniqueGenders = [...new Set(products.map(p => p.gender))].sort()
  const uniqueSegments = [...new Set(products.map(p => p.segments))].sort()

  const applyFilters = () => {
    let filtered = [...products]

    if (searchTerm) {
      const search = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (product) =>
          product.code.toLowerCase().includes(search) ||
          product.name.toLowerCase().includes(search) ||
          product.productGroup.toLowerCase().includes(search) ||
          product.gender.toLowerCase().includes(search) ||
          product.segments.toLowerCase().includes(search)
      )
    }

    // Column filters
    if (filterProductCode.length > 0) {
      filtered = filtered.filter(p => filterProductCode.includes(p.code))
    }
    if (filterProductGroup.length > 0) {
      filtered = filtered.filter(p => filterProductGroup.includes(p.productGroup))
    }
    if (filterGender.length > 0) {
      filtered = filtered.filter(p => filterGender.includes(p.gender))
    }
    if (filterSegment.length > 0) {
      filtered = filtered.filter(p => filterSegment.includes(p.segments))
    }

    setFilteredProducts(filtered)
    setCurrentPage(1)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setPreview([])
      setShowPreview(false)
      setValidating(false)
      setUploading(false)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setPreview([])
    setShowPreview(false)
    const fileInput = document.getElementById("file-upload-product-segments") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/products/segments/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "urun-segment-sablonu.xlsx"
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

      const response = await fetch("/api/products/segments/validate", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setPreview(data.preview || [])
        setShowPreview(true)
      } else {
        alert("Validasyon sırasında bir hata oluştu")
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

    if (!seasonId) {
      alert("Sezon bilgisi bulunamadı")
      return
    }

    // Preview yoksa veya boşsa önce validation yapılmalı
    if (!showPreview || preview.length === 0) {
      alert("Lütfen önce 'Önizleme Göster' butonuna tıklayarak dosyayı doğrulayın")
      return
    }

    // Geçerli satır yoksa uyarı ver
    const validRows = preview.filter((row) => row.isValid)
    if (validRows.length === 0) {
      alert("Yüklenecek geçerli satır bulunamadı. Lütfen dosyanızı kontrol edin.")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch(`/api/products/segments/bulk?seasonId=${seasonId}`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        console.log("[Frontend] Bulk Upload Response:", data)
        console.log("[Frontend] Saved Count:", data.savedCount)
        console.log("[Frontend] Error Count:", data.errorCount)
        console.log("[Frontend] Results:", data.results)
        
        // Hata detaylarını sadece console'da yazdır (alert'te gösterme)
        if (data.errors && data.errors.length > 0) {
          console.log("[Frontend] ERROR DETAILS:")
          data.errors.forEach((err: any, index: number) => {
            console.log(`  Error ${index + 1}: Row ${err.row}, Product Code: ${err.productCode}, Error: ${err.error}`)
          })
        }
        
        // Sadece başarı mesajını göster
        if (data.savedCount > 0) {
          alert(`${data.savedCount} ürün-segment eşleşmesi başarıyla güncellendi.`)
        } else {
          alert("Hiçbir kayıt güncellenemedi. Lütfen dosyanızı kontrol edin.")
        }
        loadProducts()
        handleRemoveFile()
      } else {
        const error = await response.json()
        console.error("[Frontend] Bulk Upload Error:", error)
        alert(`Hata: ${error.error || "Dosya yüklenirken bir hata oluştu"}`)
      }
    } catch (error) {
      alert("Dosya yüklenirken bir hata oluştu")
    } finally {
      setUploading(false)
    }
  }

  const handleCancel = () => {
    handleRemoveFile()
  }

  const handleSegmentToggle = (productId: string, segmentId: string) => {
    setSelectedSegments((prev) => {
      const current = prev[productId] || []
      if (current.includes(segmentId)) {
        return {
          ...prev,
          [productId]: current.filter((id) => id !== segmentId),
        }
      } else {
        return {
          ...prev,
          [productId]: [...current, segmentId],
        }
      }
    })
  }

  const handleSelectAll = () => {
    const newSelectAll = !selectAll
    setSelectAll(newSelectAll)

    if (newSelectAll) {
      // Sadece ürün checkbox'larını seç (segmentleri seçme)
      const newSelectedProducts = new Set(paginatedProducts.map((p) => p.id))
      setSelectedProducts(newSelectedProducts)
    } else {
      // Tüm seçimleri kaldır
      setSelectedProducts(new Set())
      // Segment seçimlerini de temizle
      const cleared: Record<string, string[]> = {}
      paginatedProducts.forEach((product) => {
        cleared[product.id] = []
      })
      setSelectedSegments((prev) => ({ ...prev, ...cleared }))
    }
  }

  const handleUpdate = async () => {
    if (!seasonId) {
      alert("Sezon bilgisi bulunamadı")
      return
    }

    setUpdating(true)
    try {
      const updates = Object.entries(selectedSegments)
        .filter(([productId, segmentIds]) => {
          // Sadece değişiklik yapılan ürünleri güncelle
          const product = products.find((p) => p.id === productId)
          if (!product) return false
          const currentSegmentIds = product.segmentIds || []
          const newSegmentIds = segmentIds || []
          // Sıralamayı normalize et
          const currentSorted = [...currentSegmentIds].sort().join(",")
          const newSorted = [...newSegmentIds].sort().join(",")
          return currentSorted !== newSorted
        })
        .map(([productId, segmentIds]) => ({
          productId,
          segmentIds,
          seasonId,
        }))

      if (updates.length === 0) {
        alert("Değişiklik yapılmadı")
        setUpdating(false)
        return
      }

      // Her ürün için güncelleme yap
      for (const update of updates) {
        const response = await fetch("/api/products/segments", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(update),
        })

        if (!response.ok) {
          const error = await response.json()
          alert(`Hata: ${error.error || "Segment güncellenirken bir hata oluştu"}`)
          return
        }
      }

      alert("Segmentler başarıyla güncellendi!")
      loadProducts()
    } catch (error) {
      alert("Segment güncellenirken bir hata oluştu")
    } finally {
      setUpdating(false)
    }
  }

  const handleCancelChanges = () => {
    // Değişiklikleri iptal et - mevcut segmentleri geri yükle
    const initialSelected: Record<string, string[]> = {}
    products.forEach((product) => {
      initialSelected[product.id] = product.segmentIds || []
    })
    setSelectedSegments(initialSelected)
    setSelectAll(false)
    setSelectedProducts(new Set())
  }

  const handleExportAll = async () => {
    if (!seasonId) {
      alert("Sezon bilgisi bulunamadı")
      return
    }

    try {
      const response = await fetch(`/api/products/segments/export?seasonId=${seasonId}`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `urun-segment-listesi-${new Date().toISOString().split("T")[0]}.xlsx`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert("Export sırasında bir hata oluştu")
      }
    } catch (error) {
      alert("Export sırasında bir hata oluştu")
    }
  }

  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredProducts.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = filteredProducts.map((product) => ({
      "Ürün Kodu": product.code,
      "Ürün Adı": product.name,
      "Ürün Grubu": product.productGroup,
      "Cinsiyet": product.gender,
      "Segment": product.segments,
    }))

    if (format === "copy") {
      const text = data.map((row) => Object.values(row).join("\t")).join("\n")
      await navigator.clipboard.writeText(text)
      alert("Veriler panoya kopyalandı")
    } else if (format === "csv") {
      const csv = [Object.keys(data[0]).join(","), ...data.map((row) => Object.values(row).join(","))].join("\n")
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "urun-segment-listesi.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Ürün Segment")
      XLSX.writeFile(wb, "urun-segment-listesi.xlsx")
    } else if (format === "pdf") {
      const doc = new jsPDF()
      ;(doc as any).autoTable({
        head: [Object.keys(data[0])],
        body: data.map((row) => Object.values(row)),
      })
      doc.save("urun-segment-listesi.pdf")
    }
  }

  const validCount = preview.filter((p) => p.isValid).length
  const invalidCount = preview.filter((p) => !p.isValid).length

  const paginatedProducts =
    pageSize === -1
      ? filteredProducts
      : filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const totalPages = pageSize === -1 ? 1 : Math.ceil(filteredProducts.length / pageSize)

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Ürün Segment Tanımlama</h1>

      {/* Excel Yükleme Bölümü */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Dosya Aktar</CardTitle>
          <CardDescription>Şablon föy formatı kullanılarak toplu ürün-segment tanımlaması yapın</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4">
              <label
                htmlFor="file-upload-product-segments"
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
              >
                <Upload className="w-4 h-4" />
                Dosya Seç
              </label>
              <input
                id="file-upload-product-segments"
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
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
              className="text-sm text-blue-600 hover:text-blue-800 underline text-left flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Şablon için tıklayınız.
            </button>
          </div>

          {file && (
            <div className="flex gap-3">
              <Button onClick={handleValidate} disabled={validating}>
                {validating ? "Önizleme yükleniyor..." : "Önizleme Göster"}
              </Button>
              {showPreview && (
                <>
                  <Button
                    onClick={handleUpload}
                    disabled={uploading || validCount === 0}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {uploading ? "Kaydediliyor..." : `Tamam (${validCount} geçerli)`}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleCancel}>
                    <X className="w-4 h-4 mr-2" />
                    Vazgeç
                  </Button>
                </>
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
                      <th className="text-left p-2 border-b">Ürün Kodu</th>
                      <th className="text-left p-2 border-b">Segment</th>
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
                        <td className="p-2">{row.segment}</td>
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
        </CardContent>
      </Card>

      {/* Filtreler ve Export */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex justify-between items-center gap-4">
            <div className="flex gap-2 items-center">
              <Button onClick={() => handleExport("copy")} variant="outline" size="sm">
                Copy
              </Button>
              <Button onClick={() => handleExport("csv")} variant="outline" size="sm">
                CSV
              </Button>
              <Button onClick={() => handleExport("excel")} variant="outline" size="sm">
                Excel
              </Button>
              <Button onClick={() => handleExport("pdf")} variant="outline" size="sm">
                PDF
              </Button>
              <div className="flex items-center gap-2 ml-4">
                <label className="text-sm text-gray-600">Sayfada</label>
                <select
                  value={pageSize === filteredProducts.length ? -1 : pageSize}
                  onChange={(e) => {
                    const value = e.target.value === "-1" ? filteredProducts.length : Number(e.target.value)
                    setPageSize(value)
                    setCurrentPage(1)
                  }}
                  className="px-2 py-1 border rounded text-sm"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={-1}>Tümü</option>
                </select>
                <label className="text-sm text-gray-600">Kayıt Göster</label>
              </div>
            </div>
            <div className="flex gap-2 items-center">
              <Button onClick={handleExportAll} className="bg-blue-600 hover:bg-blue-700">
                <Download className="w-4 h-4 mr-2" />
                Ürünleri Excel'e Aktar
              </Button>
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Bul:"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-64"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ana Tablo */}
      {loading ? (
        <Card>
          <CardContent className="py-8">
            <div className="text-center">Yükleniyor...</div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Ürün Segment Listesi</CardTitle>
              <CardDescription>Toplam {filteredProducts.length} kayıt</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse min-w-full">
                  <thead>
                    <tr className="border-b bg-gray-100">
                      <th className="text-left p-2 font-semibold">
                        <input
                          type="checkbox"
                          checked={selectAll}
                          onChange={handleSelectAll}
                          className="w-4 h-4"
                          title="Tümünü Seç"
                        />
                      </th>
                      <th className="text-left p-2 font-semibold">Görsel</th>
                      <th className="text-left p-2 font-semibold">Ürün Kodu</th>
                      <th className="text-left p-2 font-semibold">Ürün Grubu</th>
                      <th className="text-left p-2 font-semibold">Cinsiyet</th>
                      <th className="text-left p-2 font-semibold">Segment</th>
                      <th className="text-left p-2 font-semibold">Düzenlenen Segment</th>
                    </tr>
                    <tr className="border-b bg-gray-50">
                      <th className="text-left p-2"></th>
                      <th className="text-left p-2"></th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueProductCodes}
                          selected={filterProductCode}
                          onChange={setFilterProductCode}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueProductGroups}
                          selected={filterProductGroup}
                          onChange={setFilterProductGroup}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueGenders}
                          selected={filterGender}
                          onChange={setFilterGender}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueSegments}
                          selected={filterSegment}
                          onChange={setFilterSegment}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedProducts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center p-8 text-gray-500">
                          Kayıt bulunamadı
                        </td>
                      </tr>
                    ) : (
                      paginatedProducts.map((product) => (
                        <tr key={product.id} className="border-b hover:bg-gray-50">
                          <td className="p-2">
                            <input
                              type="checkbox"
                              checked={selectedProducts.has(product.id)}
                              onChange={() => {
                                // Tekil ürün seçimi için toggle
                                setSelectedProducts((prev) => {
                                  const newSet = new Set(prev)
                                  if (newSet.has(product.id)) {
                                    newSet.delete(product.id)
                                    // Ürün seçimi kaldırıldığında segment seçimlerini de temizle
                                    setSelectedSegments((prevSeg) => ({
                                      ...prevSeg,
                                      [product.id]: [],
                                    }))
                                  } else {
                                    newSet.add(product.id)
                                  }
                                  return newSet
                                })
                                // Tümünü seç durumunu güncelle
                                setSelectAll(false)
                              }}
                              className="w-4 h-4"
                            />
                          </td>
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
                          <td className="p-2 text-sm font-medium">{product.code}</td>
                          <td className="p-2 text-sm">{product.productGroup}</td>
                          <td className="p-2 text-sm">{product.gender}</td>
                          <td className="p-2 text-sm">{product.segments}</td>
                          <td className="p-2">
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setOpenDropdownId(openDropdownId === product.id ? null : product.id)}
                                className="w-48 flex items-center justify-between border rounded-md px-3 py-2 text-sm bg-white hover:bg-gray-50"
                              >
                                <div className="flex flex-wrap gap-1 flex-1 text-left">
                                  {(selectedSegments[product.id] || []).length === 0 ? (
                                    <span className="text-gray-500">Segment seçin</span>
                                  ) : (
                                    <span className="text-gray-700">
                                      {(selectedSegments[product.id] || []).length} segment seçildi
                                    </span>
                                  )}
                                </div>
                                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${openDropdownId === product.id ? "rotate-180" : ""}`} />
                              </button>
                              
                              {openDropdownId === product.id && (
                                <div className="absolute z-50 w-48 mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-auto">
                                  {segments.map((segment) => (
                                    <label
                                      key={segment.id}
                                      className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={(selectedSegments[product.id] || []).includes(segment.id)}
                                        onChange={() => handleSegmentToggle(product.id, segment.id)}
                                        className="w-4 h-4 text-blue-600 rounded mr-2"
                                      />
                                      <span className="text-sm">{segment.name}</span>
                                    </label>
                                  ))}
                                </div>
                              )}
                              
                              {/* Seçilen segmentler tag olarak */}
                              {(selectedSegments[product.id] || []).length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {(selectedSegments[product.id] || []).map((segId) => {
                                    const seg = segments.find(s => s.id === segId)
                                    return seg ? (
                                      <span
                                        key={segId}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                                      >
                                        {seg.name}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            handleSegmentToggle(product.id, segId)
                                          }}
                                          className="hover:text-blue-600"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                    ) : null
                                  })}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex justify-between items-center">
                  <div className="text-sm text-gray-600">
                    Sayfa {currentPage} / {totalPages}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      size="sm"
                      variant="outline"
                    >
                      Önceki
                    </Button>
                    <Button
                      onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      size="sm"
                      variant="outline"
                    >
                      Sonraki
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Güncelle ve Vazgeç Butonları */}
          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={handleCancelChanges} size="lg">
              <X className="w-4 h-4 mr-2" />
              Vazgeç
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={updating}
              className="bg-blue-600 hover:bg-blue-700"
              size="lg"
            >
              {updating ? "Güncelleniyor..." : "Güncelle"}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
