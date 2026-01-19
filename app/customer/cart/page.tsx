"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import {
  ShoppingCart,
  Package,
  Upload,
  Download,
  FileSpreadsheet,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronDown,
  X,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface CartItem {
  id: string
  productId: string
  quantity: number
  addedBy: string
  product: {
    id: string
    code: string
    name: string
    productGroup?: string
    productCategory?: string
    gender?: string
    division?: string
    subCategory?: string
    productVertical?: string
    image?: string
    imageUrl?: string
    productPrices?: Array<{
      bafPrice?: number
      psfPrice?: number
    }>
  }
  assortment?: {
    code: string
    items: Array<{ sizeUS: string; quantity: number }>
  }
  userAssortment?: {
    name: string
    items: Array<{ sizeUS: string; quantity: number }>
  }
  location?: {
    locationCode: string
    locationName: string
  }
}

interface CartSummary {
  byVertical: Record<
    string,
    {
      quantity: number
      bafTotal: number
      psfTotal: number
    }
  >
  totalQuantity: number
  totalBAF: number
  totalPSF: number
}

interface ValidationResult {
  row: number
  productCode: string
  locationCode: string
  isValid: boolean
  error?: string
}

export default function CartPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [filteredItems, setFilteredItems] = useState<CartItem[]>([])
  const [summary, setSummary] = useState<CartSummary | null>(null)
  const [filterOptions, setFilterOptions] = useState<{
    productGroups: string[]
    genders: string[]
  }>({ productGroups: [], genders: [] })
  const [loading, setLoading] = useState(true)
  const [selectedProductGroup, setSelectedProductGroup] = useState<string>("")
  const [selectedGender, setSelectedGender] = useState<string>("")
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set())
  const [editQuantities, setEditQuantities] = useState<Record<string, Record<string, number>>>({})
  const saveQuantityDebounced = useRef<Record<string, NodeJS.Timeout>>({})

  // Excel upload state
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [validationResults, setValidationResults] = useState<ValidationResult[]>([])
  const [uploadSummary, setUploadSummary] = useState<{
    total: number
    valid: number
    invalid: number
  } | null>(null)
  const [invalidColumns, setInvalidColumns] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)

  const loadCart = useCallback(async () => {
    if (!session?.seasonId) return

    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedProductGroup) params.append("productGroup", selectedProductGroup)
      if (selectedGender) params.append("gender", selectedGender)

      const response = await fetch(`/api/customer/cart?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        setCartItems(data.items || [])
        setFilteredItems(data.filteredItems || data.items || [])
        setSummary(data.summary || null)
        setFilterOptions(data.filterOptions || { productGroups: [], genders: [] })
      }
    } catch (error) {
      console.error("Sepet yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }, [session?.seasonId, selectedProductGroup, selectedGender])

  useEffect(() => {
    if (session?.seasonId) {
      loadCart()
    }
  }, [session?.seasonId, loadCart])

  // Asorti itemlarını hesapla (useEffect'ten önce tanımlanmalı)
  const getAssortmentItems = useCallback((item: CartItem) => {
    return item.assortment?.items || item.userAssortment?.items || []
  }, [])

  // Mevcut miktarları editQuantities'e yükle
  useEffect(() => {
    const initialQuantities: Record<string, Record<string, number>> = {}
    filteredItems.forEach((item) => {
      const assortmentItems = getAssortmentItems(item)
      const sizeQty: Record<string, number> = {}
      assortmentItems.forEach((ai: any) => {
        sizeQty[ai.sizeUS] = ai.quantity * item.quantity
      })
      // Sadece henüz set edilmemişse set et (kullanıcı düzenleme yapmışsa koru)
      if (!editQuantities[item.id]) {
        initialQuantities[item.id] = sizeQty
      } else {
        initialQuantities[item.id] = editQuantities[item.id]
      }
    })
    setEditQuantities((prev) => ({ ...prev, ...initialQuantities }))
  }, [filteredItems, getAssortmentItems])

  const handleDeleteSelected = async () => {
    if (selectedItems.size === 0) return

    if (!confirm(`${selectedItems.size} ürünü silmek istediğinize emin misiniz?`)) {
      return
    }

    try {
      for (const itemId of selectedItems) {
        await fetch(`/api/customer/cart/items/${itemId}`, {
          method: "DELETE",
        })
      }
      setSelectedItems(new Set())
      loadCart()
    } catch (error) {
      console.error("Silme hatası:", error)
    }
  }

  const handleSelectAll = () => {
    if (selectedItems.size === filteredItems.length) {
      setSelectedItems(new Set())
    } else {
      setSelectedItems(new Set(filteredItems.map((item) => item.id)))
    }
  }

  const handleSelectItem = (itemId: string) => {
    setSelectedItems((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(itemId)) {
        newSet.delete(itemId)
      } else {
        newSet.add(itemId)
      }
      return newSet
    })
  }

  const handleCompleteOrder = async () => {
    if (cartItems.length === 0) {
      alert("Sepetiniz boş")
      return
    }

    if (!confirm("Siparişi tamamlamak istediğinize emin misiniz? Sipariş oluşturulduktan sonra sepetiniz temizlenecektir.")) {
      return
    }

    try {
      // Sipariş oluştur (sözleşme onayı false olarak başlatılacak, sipariş föyü sayfasında onaylanacak)
      const response = await fetch("/api/customer/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: "",
          contractApproved: false, // Sipariş föyü sayfasında onaylanacak
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Sipariş oluşturulamadı")
      }

      const order = await response.json()
      
      // Sipariş föyü sayfasına yönlendir
      router.push(`/customer/orders/${order.id}`)
    } catch (error: any) {
      console.error("Sipariş oluşturma hatası:", error)
      alert(error.message || "Sipariş oluşturulamadı")
    }
  }

  const handleQuantityChange = async (itemId: string, sizeUS: string, newQuantity: number) => {
    // Önce local state'i güncelle (anında görünürlük için)
    setEditQuantities((prev) => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || {}),
        [sizeUS]: newQuantity,
      },
    }))

    // Önceki timeout'u iptal et
    const key = `${itemId}-${sizeUS}`
    if (saveQuantityDebounced.current[key]) {
      clearTimeout(saveQuantityDebounced.current[key])
    }

    // 1 saniye sonra kaydet
    saveQuantityDebounced.current[key] = setTimeout(async () => {
      const item = filteredItems.find((i) => i.id === itemId)
      if (!item) return

      try {
        // Tüm beden miktarlarını topla
        const currentQuantities = editQuantities[itemId] || {}
        const allQuantities = {
          ...currentQuantities,
          [sizeUS]: newQuantity,
        }

        // Eğer userAssortment varsa, onu güncelle
        if (item.userAssortment) {
          const response = await fetch(`/api/customer/user-assortments/${item.userAssortment.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: Object.entries(allQuantities).map(([size, qty]) => ({
                sizeUS: size,
                quantity: qty || 0,
              })),
            }),
          })

          if (!response.ok) {
            throw new Error("Miktar güncellenemedi")
          }
        } else if (item.assortment) {
          // Önerilen asorti kullanılıyorsa, yeni bir userAssortment oluştur
          const response = await fetch("/api/customer/user-assortments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: `Custom - ${item.product.code}`,
              productGroup: item.product.productGroup,
              gender: item.product.gender,
              items: Object.entries(allQuantities).map(([size, qty]) => ({
                sizeUS: size,
                quantity: qty || 0,
              })),
            }),
          })

          if (!response.ok) {
            throw new Error("Asorti oluşturulamadı")
          }

          const newUserAssortment = await response.json()

          // CartItem'ı güncelle
          await fetch(`/api/customer/cart/items/${itemId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userAssortmentId: newUserAssortment.id,
              assortmentId: null,
            }),
          })
        }

        // Sepeti yeniden yükle
        loadCart()
      } catch (error: any) {
        console.error("Miktar güncelleme hatası:", error)
      }
    }, 1000) // 1 saniye bekle
  }

  const handleQuantityBlur = async (itemId: string) => {
    // Blur olduğunda tüm timeout'ları temizle ve hemen kaydet
    Object.keys(saveQuantityDebounced.current).forEach((key) => {
      if (key.startsWith(`${itemId}-`)) {
        clearTimeout(saveQuantityDebounced.current[key])
        delete saveQuantityDebounced.current[key]
      }
    })

    const item = filteredItems.find((i) => i.id === itemId)
    if (!item) return

    const quantities = editQuantities[itemId]
    if (!quantities) return

    try {
      // Eğer userAssortment varsa, onu güncelle
      if (item.userAssortment) {
        const response = await fetch(`/api/customer/user-assortments/${item.userAssortment.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: Object.entries(quantities).map(([sizeUS, quantity]) => ({
              sizeUS,
              quantity: quantity || 0,
            })),
          }),
        })

        if (!response.ok) {
          throw new Error("Miktar güncellenemedi")
        }
      } else if (item.assortment) {
        // Önerilen asorti kullanılıyorsa, yeni bir userAssortment oluştur
        const response = await fetch("/api/customer/user-assortments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: `Custom - ${item.product.code}`,
            productGroup: item.product.productGroup,
            gender: item.product.gender,
            items: Object.entries(quantities).map(([sizeUS, quantity]) => ({
              sizeUS,
              quantity: quantity || 0,
            })),
          }),
        })

        if (!response.ok) {
          throw new Error("Asorti oluşturulamadı")
        }

        const newUserAssortment = await response.json()

        // CartItem'ı güncelle
        await fetch(`/api/customer/cart/items/${itemId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userAssortmentId: newUserAssortment.id,
            assortmentId: null,
          }),
        })
      }

      // Sepeti yeniden yükle
      loadCart()
    } catch (error: any) {
      console.error("Miktar güncelleme hatası:", error)
    }
  }

  const handleExcelDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/customer/cart/excel-template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "siparis_sablonu.xlsx"
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (error) {
      console.error("Şablon indirme hatası:", error)
    }
  }

  const handleExcelExport = async () => {
    try {
      const response = await fetch("/api/customer/cart/export-excel")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `sepet_${new Date().toISOString().slice(0, 10)}.xlsx`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert("Sepet boş veya bir hata oluştu")
      }
    } catch (error) {
      console.error("Excel export hatası:", error)
    }
  }

  const handlePdfExport = async () => {
    try {
      const response = await fetch("/api/customer/cart/export-pdf")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        // Yeni pencerede aç (kullanıcı yazdırabilir veya PDF olarak kaydedebilir)
        const newWindow = window.open(url, "_blank")
        if (newWindow) {
          newWindow.onload = () => {
            newWindow.print()
          }
        }
      } else {
        alert("Sepet boş veya bir hata oluştu")
      }
    } catch (error) {
      console.error("PDF export hatası:", error)
    }
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadFile(file)
    setUploading(true)

    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("action", "validate")

      const response = await fetch("/api/customer/cart/excel-upload", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setValidationResults(data.results || [])
        setUploadSummary(data.summary || null)
        setInvalidColumns(data.invalidColumns || [])
      } else {
        const error = await response.json()
        alert(error.error || "Dosya yüklenemedi")
      }
    } catch (error) {
      console.error("Dosya yükleme hatası:", error)
      alert("Bir hata oluştu")
    } finally {
      setUploading(false)
    }
  }

  const handleUploadSave = async () => {
    if (!uploadFile) return

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", uploadFile)
      formData.append("action", "save")

      const response = await fetch("/api/customer/cart/excel-upload", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        alert(data.message)
        setShowUploadModal(false)
        setUploadFile(null)
        setValidationResults([])
        setUploadSummary(null)
        setInvalidColumns([])
        loadCart()
      } else {
        const error = await response.json()
        alert(error.error || "Kayıt yapılamadı")
      }
    } catch (error) {
      console.error("Kaydetme hatası:", error)
      alert("Bir hata oluştu")
    } finally {
      setUploading(false)
    }
  }

  const handleUploadCancel = () => {
    setShowUploadModal(false)
    setUploadFile(null)
    setValidationResults([])
    setUploadSummary(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleExportErrors = () => {
    // Hatalı satırları Excel'e aktar
    const errorRows = validationResults.filter((r) => !r.isValid)
    if (errorRows.length === 0) return

    // Basit CSV export
    const csvContent = [
      "Satır,Ürün Kodu,Lokasyon Kodu,Hata",
      ...errorRows.map(
        (r) => `${r.row},"${r.productCode}","${r.locationCode}","${r.error || ""}"`
      ),
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "hatali_satirlar.csv"
    document.body.appendChild(a)
    a.click()
    window.URL.revokeObjectURL(url)
    document.body.removeChild(a)
  }


  const getAssortmentType = (item: CartItem) => {
    if (item.assortment) return "Önerilen Asorti"
    if (item.userAssortment) return "Kendin Yarat"
    return "-"
  }

  const getTotalQuantity = (item: CartItem) => {
    const assortmentItems = getAssortmentItems(item)
    const assortmentTotal = assortmentItems.reduce((sum, i) => sum + i.quantity, 0)
    return assortmentTotal * item.quantity
  }

  const getAssortmentQuantity = (item: CartItem) => {
    // Asorti miktarı: Asorti items'ların toplamı (Asorti Katı ile çarpılmadan)
    const assortmentItems = getAssortmentItems(item)
    return assortmentItems.reduce((sum, i) => sum + i.quantity, 0)
  }

  // Tüm benzersiz bedenleri topla
  const allSizes = Array.from(
    new Set(
      filteredItems.flatMap((item) =>
        getAssortmentItems(item).map((i) => i.sizeUS)
      )
    )
  ).sort()

  // Boş state
  if (!loading && cartItems.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
            <ShoppingCart className="w-12 h-12 text-gray-400" />
          </div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">Sepetiniz boş</h2>
          <p className="text-gray-600 mb-6 max-w-md">
            Ürün ekleyerek siparişinizi oluşturabilirsiniz.
          </p>
          <div className="flex gap-3">
            <Button onClick={() => router.push("/customer")} className="bg-blue-600 hover:bg-blue-700">
              <Package className="w-4 h-4 mr-2" />
              Ürün Seçiniz
            </Button>
            <Button variant="outline" onClick={handleExcelDownloadTemplate}>
              <Download className="w-4 h-4 mr-2" />
              Şablon İndir
            </Button>
            <Button variant="outline" onClick={() => setShowUploadModal(true)}>
              <Upload className="w-4 h-4 mr-2" />
              Excel Yükle
            </Button>
          </div>
        </div>

        {/* Upload Modal */}
        {showUploadModal && (
          <UploadModal
            show={showUploadModal}
            onClose={handleUploadCancel}
            onFileSelect={handleFileSelect}
            onSave={handleUploadSave}
            onExportErrors={handleExportErrors}
            uploadFile={uploadFile}
            validationResults={validationResults}
            uploadSummary={uploadSummary}
            uploading={uploading}
            fileInputRef={fileInputRef}
          />
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Sepet yükleniyor...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Başlık ve Aksiyonlar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sepetim</h1>
          <p className="text-gray-600 mt-1">{cartItems.length} ürün</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExcelDownloadTemplate}>
            <Download className="w-4 h-4 mr-2" />
            Şablon İndir
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowUploadModal(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Excel Yükle
          </Button>
          <Button variant="outline" size="sm" onClick={handleExcelExport}>
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Excel İndir
          </Button>
          <Button variant="outline" size="sm" onClick={handlePdfExport}>
            <FileText className="w-4 h-4 mr-2" />
            PDF İndir
          </Button>
          {selectedItems.size > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Seçilenleri Sil ({selectedItems.size})
            </Button>
          )}
        </div>
      </div>

      {/* Filtreler */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Product Group
            </label>
            <Select value={selectedProductGroup || "all"} onValueChange={(value) => setSelectedProductGroup(value === "all" ? "" : value)}>
              <SelectTrigger>
                <SelectValue placeholder="Tümü" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tümü</SelectItem>
                {filterOptions.productGroups.map((group) => (
                  <SelectItem key={group} value={group}>
                    {group}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Gender
            </label>
            <Select value={selectedGender || "all"} onValueChange={(value) => setSelectedGender(value === "all" ? "" : value)}>
              <SelectTrigger>
                <SelectValue placeholder="Tümü" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tümü</SelectItem>
                {filterOptions.genders.map((gender) => (
                  <SelectItem key={gender} value={gender}>
                    {gender}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Sepet Tablosu */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedItems.size === filteredItems.length && filteredItems.length > 0}
                    onChange={handleSelectAll}
                    className="rounded"
                  />
                </th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Location Name</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Product Group</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Gender</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Division</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Sub Category</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Ürün Kodu</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Ürün Adı</th>
                <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">PSF USD</th>
                <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">BAF USD</th>
                <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">Asorti Seçimi</th>
                <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">Asorti Miktarı</th>
                <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">Asorti Katı</th>
                <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">Toplam Adet</th>
                {allSizes.map((size) => (
                  <th key={size} className="p-3 text-center text-xs font-medium text-gray-500 uppercase">
                    {size}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredItems.map((item) => {
                // ProductPrice'tan BAF ve PSF fiyatlarını bul (currency'ye göre - USD öncelikli)
                const prices = item.product.productPrices || []
                // USD öncelikli, yoksa diğer para birimlerini kullan
                const bafPriceRecord = prices.find((p: any) => 
                  p.currency === "BAF Dolar" || p.currency === "BAF USD" || 
                  p.currency === "BAF" || p.currency === "BAF Euro"
                ) || prices.find((p: any) => p.currency?.includes("BAF"))
                const psfPriceRecord = prices.find((p: any) => 
                  p.currency === "PSF Dolar" || p.currency === "PSF USD" || 
                  p.currency === "PSF" || p.currency === "PSF Euro" || p.currency === "PSF TRY"
                ) || prices.find((p: any) => p.currency?.includes("PSF"))
                
                const bafPrice = bafPriceRecord ? parseFloat(bafPriceRecord.price.toString()) : 0
                const psfPrice = psfPriceRecord ? parseFloat(psfPriceRecord.price.toString()) : 0
                
                const totalQty = getTotalQuantity(item)
                const assortmentItems = getAssortmentItems(item)
                const sizeQuantities: Record<string, number> = {}
                assortmentItems.forEach((ai) => {
                  sizeQuantities[ai.sizeUS] = ai.quantity * item.quantity
                })

                return (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedItems.has(item.id)}
                        onChange={() => handleSelectItem(item.id)}
                        className="rounded"
                      />
                    </td>
                    <td className="p-3">
                      <div className="w-12 h-12 bg-gray-100 rounded overflow-hidden relative">
                        {(() => {
                          // Önce imageUrl varsa onu kullan, yoksa API endpoint'ini kullan
                          const imageSrc = item.product.imageUrl || 
                            (item.product.code ? `/api/products/${encodeURIComponent(item.product.code)}/image` : null)
                          
                          if (!imageSrc) {
                            return (
                              <div className="w-full h-full flex items-center justify-center">
                                <Package className="w-6 h-6 text-gray-300" />
                              </div>
                            )
                          }
                          
                          return (
                            <Image
                              src={imageSrc}
                              alt={item.product.name}
                              width={48}
                              height={48}
                              sizes="48px"
                              className="object-cover w-full h-full"
                              unoptimized={imageSrc.startsWith('/api/')}
                            />
                          )
                        })()}
                      </div>
                    </td>
                    <td className="p-3 text-sm">
                      <div>{item.location?.locationName || "-"}</div>
                      <div className="text-xs text-gray-500">{item.location?.locationCode || ""}</div>
                    </td>
                    <td className="p-3 text-sm">{item.product.productGroup || "-"}</td>
                    <td className="p-3 text-sm">{item.product.gender || "-"}</td>
                    <td className="p-3 text-sm">{item.product.division || "-"}</td>
                    <td className="p-3 text-sm">{item.product.subCategory || "-"}</td>
                    <td className="p-3 text-sm font-medium">{item.product.code}</td>
                    <td className="p-3 text-sm">{item.product.name}</td>
                    <td className="p-3 text-sm text-right">{psfPrice > 0 ? `$${psfPrice.toFixed(2)}` : "-"}</td>
                    <td className="p-3 text-sm text-right">{bafPrice > 0 ? `$${bafPrice.toFixed(2)}` : "-"}</td>
                    <td className="p-3 text-sm">{getAssortmentType(item)}</td>
                    <td className="p-3 text-sm text-right">{getAssortmentQuantity(item)}</td>
                    <td className="p-3 text-sm text-right">{item.quantity}</td>
                    <td className="p-3 text-sm text-right font-medium">{totalQty}</td>
                    {allSizes.map((size) => (
                      <td key={size} className="p-3 text-center text-sm">
                        <Input
                          type="number"
                          min="0"
                          value={editQuantities[item.id]?.[size] ?? sizeQuantities[size] ?? 0}
                          onChange={(e) => {
                            const newValue = parseInt(e.target.value) || 0
                            handleQuantityChange(item.id, size, newValue)
                          }}
                          onBlur={() => {
                            handleQuantityBlur(item.id)
                          }}
                          className="w-16 h-8 text-center"
                        />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Özet Tablo */}
      {summary && (
        <Card className="p-4">
          <h3 className="text-lg font-semibold mb-4">Özet (Product Vertical Bazında)</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Product Vertical
                  </th>
                  <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">
                    Toplam Adet
                  </th>
                  <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">
                    BAF Toplam €
                  </th>
                  <th className="p-3 text-right text-xs font-medium text-gray-500 uppercase">
                    PSF Toplam €
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {Object.entries(summary.byVertical).map(([vertical, data]) => (
                  <tr key={vertical}>
                    <td className="p-3 text-sm font-medium">{vertical}</td>
                    <td className="p-3 text-sm text-right">{data.quantity}</td>
                    <td className="p-3 text-sm text-right">€{data.bafTotal.toFixed(2)}</td>
                    <td className="p-3 text-sm text-right">€{data.psfTotal.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="bg-gray-50 font-semibold">
                  <td className="p-3 text-sm">GENEL TOPLAM</td>
                  <td className="p-3 text-sm text-right">{summary.totalQuantity}</td>
                  <td className="p-3 text-sm text-right">€{summary.totalBAF.toFixed(2)}</td>
                  <td className="p-3 text-sm text-right">€{summary.totalPSF.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Alt Aksiyonlar */}
      <div className="flex justify-end gap-3">
        <Button
          variant="default"
          className="bg-green-600 hover:bg-green-700"
          onClick={handleCompleteOrder}
          disabled={cartItems.length === 0}
        >
          <CheckCircle className="w-4 h-4 mr-2" />
          Siparişi Tamamla
        </Button>
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <UploadModal
          show={showUploadModal}
          onClose={handleUploadCancel}
          onFileSelect={handleFileSelect}
          onSave={handleUploadSave}
          onExportErrors={handleExportErrors}
          uploadFile={uploadFile}
          validationResults={validationResults}
          uploadSummary={uploadSummary}
          invalidColumns={invalidColumns}
          uploading={uploading}
          fileInputRef={fileInputRef}
        />
      )}
    </div>
  )
}

// Upload Modal Component
function UploadModal({
  show,
  onClose,
  onFileSelect,
  onSave,
  onExportErrors,
  uploadFile,
  validationResults,
  uploadSummary,
  uploading,
  fileInputRef,
}: {
  show: boolean
  onClose: () => void
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void
  onSave: () => void
  onExportErrors: () => void
  uploadFile: File | null
  validationResults: ValidationResult[]
  uploadSummary: { total: number; valid: number; invalid: number } | null
  invalidColumns: string[]
  uploading: boolean
  fileInputRef: React.RefObject<HTMLInputElement>
}) {
  if (!show) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Excel ile Sepet Yükle</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Dosya Seçimi */}
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={onFileSelect}
              className="hidden"
              id="excel-upload"
            />
            <label
              htmlFor="excel-upload"
              className="cursor-pointer flex flex-col items-center"
            >
              <Upload className="w-12 h-12 text-gray-400 mb-3" />
              <span className="text-sm text-gray-600">
                {uploadFile ? uploadFile.name : "Excel dosyası seçmek için tıklayın"}
              </span>
            </label>
          </div>

          {/* Validasyon Sonuçları */}
          {uploadSummary && (
            <>
              <div className="flex gap-4">
                <div className="flex-1 p-4 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="font-medium text-green-800">
                      Geçerli: {uploadSummary.valid}
                    </span>
                  </div>
                </div>
                <div className="flex-1 p-4 bg-red-50 rounded-lg border border-red-200">
                  <div className="flex items-center gap-2">
                    <XCircle className="w-5 h-5 text-red-600" />
                    <span className="font-medium text-red-800">
                      Hatalı: {uploadSummary.invalid}
                    </span>
                  </div>
                </div>
              </div>

              {/* Format Dışı Sütunlar */}
              {invalidColumns.length > 0 && (
                <div className="border rounded-lg overflow-hidden border-red-300">
                  <div className="bg-red-50 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-red-800">Format Dışı Sütunlar</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onExportErrors}
                        className="text-red-600"
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Excel'e Aktar
                      </Button>
                    </div>
                    <div className="text-sm text-red-700">
                      <p className="mb-2">Aşağıdaki sütunlar beklenen formatta değil:</p>
                      <ul className="list-disc list-inside space-y-1">
                        {invalidColumns.map((col) => (
                          <li key={col}>{col}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Hata Listesi */}
              {validationResults.filter((r) => !r.isValid).length > 0 && (
                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-red-50 p-3 flex items-center justify-between">
                    <span className="font-medium text-red-800">Hatalı Satırlar</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={onExportErrors}
                      className="text-red-600"
                    >
                      <Download className="w-4 h-4 mr-1" />
                      Excel'e Aktar
                    </Button>
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="p-2 text-left text-xs font-medium text-gray-500">Satır</th>
                          <th className="p-2 text-left text-xs font-medium text-gray-500">Ürün Kodu</th>
                          <th className="p-2 text-left text-xs font-medium text-gray-500">Lokasyon</th>
                          <th className="p-2 text-left text-xs font-medium text-gray-500">Hata</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {validationResults
                          .filter((r) => !r.isValid)
                          .map((result) => (
                            <tr key={result.row} className="bg-red-50/50">
                              <td className="p-2 text-sm">{result.row}</td>
                              <td className="p-2 text-sm">{result.productCode}</td>
                              <td className="p-2 text-sm">{result.locationCode}</td>
                              <td className="p-2 text-sm text-red-600">{result.error}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Bilgi Notu */}
              {uploadSummary && uploadSummary.invalid > 0 && (
                <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                    <div className="text-sm text-yellow-800">
                      <p className="font-medium">Dikkat:</p>
                      <p>"Tamam" butonuna basarsanız yalnızca geçerli satırlar sepete eklenecek, hatalı satırlar atlanacaktır.</p>
                      <p className="mt-1">"Vazgeç" butonuna basarsanız hiçbir satır sepete eklenmeyecektir.</p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-4 border-t bg-gray-50">
          <Button variant="outline" onClick={onClose} disabled={uploading}>
            Vazgeç
          </Button>
          {uploadSummary && uploadSummary.valid > 0 && (
            <Button onClick={onSave} disabled={uploading} className="bg-green-600 hover:bg-green-700">
              {uploading ? "Kaydediliyor..." : `Tamam (${uploadSummary.valid} ürün ekle)`}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
