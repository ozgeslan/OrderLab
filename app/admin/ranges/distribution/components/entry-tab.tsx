"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Plus, X, Upload, Trash2, Download, CheckCircle } from "lucide-react"
import { useSession } from "next-auth/react"
import * as XLSX from "xlsx"

interface Product {
  id: string
  code: string
  name: string
}

interface Range {
  id: string
  name: string
}

interface ProductRangeItem {
  productCode: string
  productName: string
  rangeName: string
}

export default function EntryTab() {
  const { data: session } = useSession()
  const [allProducts, setAllProducts] = useState<Product[]>([])
  const [ranges, setRanges] = useState<Range[]>([])
  const [selectedProductCode, setSelectedProductCode] = useState("")
  const [selectedRangeId, setSelectedRangeId] = useState("")
  const [items, setItems] = useState<ProductRangeItem[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [preview, setPreview] = useState<ProductRangeItem[]>([])
  const [loading, setLoading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    loadRanges()
    if (session?.seasonId) {
      loadAllProducts()
    }
  }, [session?.seasonId])

  const loadRanges = async () => {
    try {
      const response = await fetch("/api/ranges?status=Aktif")
      if (response.ok) {
        const data = await response.json()
        setRanges(data)
      }
    } catch (error) {
      console.error("Aralık yükleme hatası:", error)
    }
  }

  const loadAllProducts = async () => {
    if (!session?.seasonId) return
    try {
      const response = await fetch(`/api/products?seasonId=${session.seasonId}`)
      if (response.ok) {
        const data = await response.json()
        setAllProducts(data)
      }
    } catch (error) {
      console.error("Ürün yükleme hatası:", error)
    }
  }

  const handleAdd = () => {
    if (!selectedProductCode || !selectedRangeId) {
      setError("Ürün kodu ve aralık seçilmelidir")
      return
    }

    const product = allProducts.find((p) => p.code === selectedProductCode)
    const range = ranges.find((r) => r.id === selectedRangeId)

    if (!product || !range) {
      setError("Geçersiz seçim")
      return
    }

    // Aynı kombinasyon kontrolü
    const exists = items.some(
      (item) => item.productCode === product.code && item.rangeName === range.name
    )

    if (exists) {
      setError("Bu kombinasyon zaten tabloda mevcut")
      return
    }

    setItems([
      ...items,
      {
        productCode: product.code,
        productName: product.name,
        rangeName: range.name,
      },
    ])

    setSelectedProductCode("")
    setError("")
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setPreview([])
      setShowPreview(false)
      setValidating(false)
      setError("")
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setPreview([])
    setShowPreview(false)
    const fileInput = document.getElementById("file-upload-entry") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/product-ranges/bulk/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "urun-aralik-dagilim-sablonu.xlsx"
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
    setError("")
    try {
      const arrayBuffer = await file.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { type: "buffer" })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(worksheet) as any[]

      const newItems: ProductRangeItem[] = []

      for (const row of data) {
        const productCode = row["Ürün Kodu"] || row["Urun Kodu"] || row["Product Code"] || row["Ürün Kodu"]?.toString().trim()
        const rangeCode = row["Aralık Kodu"] || row["Aralik Kodu"] || row["Range Code"] || row["Aralık"]?.toString().trim()

        if (!productCode || !rangeCode) continue

        // Ürün kontrolü - tüm ürünler zaten yüklü
        const product = allProducts.find((p) => p.code === productCode.toString().trim())

        // Aralık kontrolü
        const range = ranges.find((r) => r.name === rangeCode.toString().trim())

        if (product && range) {
          // Aynı kombinasyon kontrolü
          const exists = items.some(
            (item) => item.productCode === product.code && item.rangeName === range.name
          ) || newItems.some(
            (item) => item.productCode === product.code && item.rangeName === range.name
          )

          if (!exists) {
            newItems.push({
              productCode: product.code,
              productName: product.name,
              rangeName: range.name,
            })
          }
        }
      }

      setPreview(newItems)
      setShowPreview(true)
      if (newItems.length === 0) {
        setError("Geçerli ürün-aralık eşleşmesi bulunamadı")
      }
    } catch (error) {
      setError("Dosya okunurken bir hata oluştu")
    } finally {
      setValidating(false)
    }
  }

  const handleRemove = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const handleSave = async () => {
    const itemsToSave = showPreview && preview.length > 0 ? preview : items
    
    if (itemsToSave.length === 0) {
      setError("En az bir ürün-aralık eşleşmesi eklenmelidir")
      return
    }

    if (!session?.seasonId) {
      setError("Sezon bilgisi bulunamadı. Lütfen önce bir sezon seçin.")
      return
    }

    setLoading(true)
    setError("")

    try {
      const promises = itemsToSave.map(async (item) => {
        const product = allProducts.find((p) => p.code === item.productCode)
        const range = ranges.find((r) => r.name === item.rangeName)

        if (!product || !range) {
          throw new Error(`Geçersiz veri: ${item.productCode}`)
        }

        // Upsert: Eğer varsa güncelle, yoksa oluştur
        // Backend otomatik olarak session.seasonId kullanacak
        return fetch("/api/product-ranges", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: product.id,
            rangeId: range.id,
            seasonId: session.seasonId,
          }),
        })
      })

      await Promise.all(promises)
      alert("Ürün-aralık dağılımları başarıyla kaydedildi!")
      setItems([])
      setPreview([])
      setShowPreview(false)
      setFile(null)
      setSelectedProductCode("")
      setSelectedRangeId("")
      const fileInput = document.getElementById("file-upload-entry") as HTMLInputElement
      if (fileInput) fileInput.value = ""
    } catch (error: any) {
      setError(error.message || "Kaydetme sırasında bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    setItems([])
    setPreview([])
    setShowPreview(false)
    setFile(null)
    setSelectedProductCode("")
    setSelectedRangeId("")
    setError("")
    const fileInput = document.getElementById("file-upload-entry") as HTMLInputElement
    if (fileInput) fileInput.value = ""
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Yeni Ürün-Aralık Eşleşmesi</CardTitle>
          <CardDescription>
            Ürün ve aralık seçerek yeni eşleşme ekleyin veya Excel dosyası ile toplu ekleme yapın
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Ürün Kodu <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedProductCode}
                onChange={(e) => setSelectedProductCode(e.target.value)}
                className="w-full px-3 py-2 border rounded-md"
                required
              >
                <option value="">Ürün Seçin</option>
                {allProducts.map((product) => (
                  <option key={product.id} value={product.code}>
                    {product.code} - {product.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Aralık <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedRangeId}
                onChange={(e) => setSelectedRangeId(e.target.value)}
                className="w-full px-3 py-2 border rounded-md"
                required
              >
                <option value="">Aralık Seçin</option>
                {ranges.map((range) => (
                  <option key={range.id} value={range.id}>
                    {range.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-3">
            <Button type="button" onClick={handleAdd}>
              <Plus className="w-4 h-4 mr-2" />
              Ekle
            </Button>
            <div className="flex-1">
              <div className="flex items-center gap-4">
                <label
                  htmlFor="file-upload-entry"
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50 w-fit"
                >
                  <Upload className="w-4 h-4" />
                  {file ? "Farklı Dosya Seç" : "Dosya Seç"}
                </label>
                <input
                  id="file-upload-entry"
                  type="file"
                  accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
              <button
                onClick={handleDownloadTemplate}
                className="text-sm text-blue-600 hover:text-blue-800 underline text-left flex items-center gap-1 mt-1"
              >
                <Download className="w-4 h-4" />
                Şablon için tıklayınız.
              </button>
            </div>
          </div>

          {file && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-md space-y-4">
              <div className="flex items-center gap-2 text-blue-700">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">Dosya seçildi: {file.name}</span>
              </div>
              <div className="flex gap-3">
                <Button onClick={handleValidate} disabled={validating}>
                  {validating ? "Önizleme yükleniyor..." : "Önizleme Göster"}
                </Button>
                {showPreview && preview.length > 0 && (
                  <Button
                    onClick={handleSave}
                    disabled={loading}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {loading ? "Kaydediliyor..." : `Kaydet (${preview.length} kayıt)`}
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={handleRemoveFile}>
                  <X className="w-4 h-4 mr-2" />
                  Vazgeç
                </Button>
              </div>
            </div>
          )}

          {showPreview && preview.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-sm font-semibold">
                Önizleme: {preview.length} kayıt bulundu
              </div>
              <div className="overflow-x-auto border rounded-md max-h-60 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="text-left p-2 border-b">Ürün Kodu</th>
                      <th className="text-left p-2 border-b">Ürün Adı</th>
                      <th className="text-left p-2 border-b">Aralık</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((item, index) => (
                      <tr key={index} className="border-b hover:bg-gray-50">
                        <td className="p-2">{item.productCode}</td>
                        <td className="p-2">{item.productName}</td>
                        <td className="p-2">{item.rangeName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="mt-6 p-4 bg-blue-50 rounded-md">
            <h3 className="font-semibold mb-2">Şablon Föy Formatı:</h3>
            <ul className="text-sm text-gray-700 space-y-1">
              <li>• Ürün Kodu: Sistemde tanımlı ürün kodları</li>
              <li>• Aralık Kodu: Sistemde tanımlı aralık adları</li>
            </ul>
            <p className="text-xs text-gray-600 mt-2">
              Şablon dosyasını indirip örnek formatı görebilirsiniz.
            </p>
          </div>
        </CardContent>
      </Card>

      {items.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Eklenen Eşleşmeler ({items.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-gray-100">
                    <th className="text-left p-2 font-semibold">Ürün Kodu</th>
                    <th className="text-left p-2 font-semibold">Ürün Adı</th>
                    <th className="text-left p-2 font-semibold">Aralık</th>
                    <th className="text-left p-2 font-semibold">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={index} className="border-b hover:bg-gray-50">
                      <td className="p-2">{item.productCode}</td>
                      <td className="p-2">{item.productName}</td>
                      <td className="p-2">{item.rangeName}</td>
                      <td className="p-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleRemove(index)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-3 mt-4">
              <Button onClick={handleSave} disabled={loading}>
                {loading ? "Kaydediliyor..." : "Kaydet"}
              </Button>
              <Button type="button" variant="outline" onClick={handleCancel}>
                <X className="w-4 h-4 mr-2" />
                Vazgeç
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
