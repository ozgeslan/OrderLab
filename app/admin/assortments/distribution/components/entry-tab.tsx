"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Plus, X, Upload, Trash2, Download, CheckCircle } from "lucide-react"
import { useSession } from "next-auth/react"
import { MultiSelect } from "@/components/ui/multi-select"
import * as XLSX from "xlsx"

interface Product {
  id: string
  code: string
  name: string
}

interface Assortment {
  id: string
  code: string
}

interface ProductAssortmentItem {
  productCode: string
  productName: string
  assortmentCode: string
}

interface PreviewRow {
  row: number
  productCode: string
  assortmentCode: string
  isValid: boolean
  error: string | null
}

export default function EntryTab() {
  const { data: session } = useSession()
  const [allProducts, setAllProducts] = useState<Product[]>([])
  const [assortments, setAssortments] = useState<Assortment[]>([])
  const [selectedProductCodes, setSelectedProductCodes] = useState<string[]>([])
  const [selectedAssortmentId, setSelectedAssortmentId] = useState("")
  const [items, setItems] = useState<ProductAssortmentItem[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [loading, setLoading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    loadAssortments()
    if (session?.seasonId) {
      loadAllProducts()
    }
  }, [session?.seasonId])

  const loadAssortments = async () => {
    try {
      const response = await fetch("/api/assortments?status=Aktif")
      if (response.ok) {
        const data = await response.json()
        setAssortments(data)
      }
    } catch (error) {
      console.error("Asorti yükleme hatası:", error)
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
    if (selectedProductCodes.length === 0 || !selectedAssortmentId) {
      setError("En az bir ürün kodu ve asorti kodu seçilmelidir")
      return
    }

    const assortment = assortments.find((a) => a.id === selectedAssortmentId)
    if (!assortment) {
      setError("Geçersiz asorti seçimi")
      return
    }

    const newItems: ProductAssortmentItem[] = []
    const duplicates: string[] = []

    for (const productCode of selectedProductCodes) {
      const product = allProducts.find((p) => p.code === productCode)
      if (!product) continue

      // Aynı kombinasyon kontrolü
      const exists = items.some(
        (item) => item.productCode === product.code && item.assortmentCode === assortment.code
      )

      if (exists) {
        duplicates.push(productCode)
        continue
      }

      newItems.push({
        productCode: product.code,
        productName: product.name,
        assortmentCode: assortment.code,
      })
    }

    if (newItems.length > 0) {
      setItems([...items, ...newItems])
    }

    if (duplicates.length > 0) {
      setError(`Bazı kombinasyonlar zaten tabloda mevcut: ${duplicates.join(", ")}`)
    } else {
      setError("")
    }

    setSelectedProductCodes([])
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
    const fileInput = document.getElementById("file-upload-assortment-entry") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/product-assortments/bulk/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "urun-asorti-dagilim-sablonu.xlsx"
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
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" }) as any[][]

      // Başlık satırını atla
      const rows = data.slice(1)

      const productMap = new Map(allProducts.map((p) => [p.code, p]))
      const assortmentMap = new Map(assortments.map((a) => [a.code, a]))

      const previewRows: PreviewRow[] = []

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        const rowNumber = i + 2

        const productCode = row[0]?.toString().trim() || ""
        const assortmentCode = row[1]?.toString().trim() || ""

        const errors: string[] = []

        // Ürün kodu kontrolü
        if (!productCode) {
          errors.push("Ürün kodu boş olamaz")
        } else if (!productMap.has(productCode)) {
          errors.push(`Ürün kodu '${productCode}' bulunamadı`)
        }

        // Asorti kontrolü
        if (!assortmentCode) {
          errors.push("Asorti kodu boş olamaz")
        } else if (!assortmentMap.has(assortmentCode)) {
          errors.push(`Asorti kodu '${assortmentCode}' bulunamadı`)
        }

        previewRows.push({
          row: rowNumber,
          productCode,
          assortmentCode,
          isValid: errors.length === 0,
          error: errors.length > 0 ? errors.join("; ") : null,
        })
      }

      setPreview(previewRows)
      setShowPreview(true)
      
      const validCount = previewRows.filter((r) => r.isValid).length
      if (validCount === 0) {
        setError("Geçerli ürün-asorti eşleşmesi bulunamadı")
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
    // Excel önizlemesi varsa onları kaydet, yoksa manuel eklenen items'ları
    let itemsToSave: { productCode: string; assortmentCode: string }[] = []
    
    if (showPreview && preview.length > 0) {
      itemsToSave = preview
        .filter((r) => r.isValid)
        .map((r) => ({
          productCode: r.productCode,
          assortmentCode: r.assortmentCode,
        }))
    } else {
      itemsToSave = items.map((item) => ({
        productCode: item.productCode,
        assortmentCode: item.assortmentCode,
      }))
    }
    
    if (itemsToSave.length === 0) {
      setError("En az bir ürün-asorti eşleşmesi eklenmelidir")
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
        const assortment = assortments.find((a) => a.code === item.assortmentCode)

        if (!product || !assortment) {
          throw new Error(`Geçersiz veri: ${item.productCode}`)
        }

        return fetch("/api/product-assortments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: product.id,
            assortmentId: assortment.id,
            seasonId: session.seasonId,
          }),
        })
      })

      await Promise.all(promises)
      alert("Ürün-asorti dağılımları başarıyla kaydedildi!")
      setItems([])
      setPreview([])
      setShowPreview(false)
      setFile(null)
      setSelectedProductCodes([])
      setSelectedAssortmentId("")
      const fileInput = document.getElementById("file-upload-assortment-entry") as HTMLInputElement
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
    setSelectedProductCodes([])
    setSelectedAssortmentId("")
    setError("")
    const fileInput = document.getElementById("file-upload-assortment-entry") as HTMLInputElement
    if (fileInput) fileInput.value = ""
  }

  const validCount = preview.filter((r) => r.isValid).length
  const invalidCount = preview.filter((r) => !r.isValid).length

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Ürün-Asorti Girişi</CardTitle>
          <CardDescription>
            Ürün ve asorti seçerek yeni eşleşme ekleyin veya Excel dosyası ile toplu ekleme yapın.
            Birden çok ürün kodu seçebilirsiniz.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Ürün Kodu <span className="text-red-500">*</span>
              </label>
              <MultiSelect
                options={allProducts.map((p) => p.code)}
                selected={selectedProductCodes}
                onChange={setSelectedProductCodes}
                placeholder="Ürün kodu seçin (çoklu seçim)"
              />
              <p className="text-xs text-gray-500 mt-1">Birden çok ürün kodu seçebilirsiniz</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Asorti Kodu <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedAssortmentId}
                onChange={(e) => setSelectedAssortmentId(e.target.value)}
                className="w-full px-3 py-2 border rounded-md"
                required
              >
                <option value="">Asorti Seçin</option>
                {assortments.map((assortment) => (
                  <option key={assortment.id} value={assortment.id}>
                    {assortment.code}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">Tek bir asorti kodu seçilebilir</p>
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
                  htmlFor="file-upload-assortment-entry"
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50 w-fit"
                >
                  <Upload className="w-4 h-4" />
                  {file ? "Farklı Dosya Seç" : "Dosya Seç"}
                </label>
                <input
                  id="file-upload-assortment-entry"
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
                {showPreview && validCount > 0 && (
                  <Button
                    onClick={handleSave}
                    disabled={loading}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {loading ? "Kaydediliyor..." : `Kaydet (${validCount} geçerli)`}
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
              <div className="mb-2 flex justify-between items-center">
                <span className="text-sm font-semibold">
                  Önizleme: {preview.length} satır
                </span>
                <div className="flex gap-4 text-sm">
                  <span className="text-green-600">Geçerli: {validCount}</span>
                  <span className="text-red-600">Hatalı: {invalidCount}</span>
                </div>
              </div>
              <div className="overflow-x-auto border rounded-md max-h-60 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="text-left p-2 border-b">Satır</th>
                      <th className="text-left p-2 border-b">Ürün Kodu</th>
                      <th className="text-left p-2 border-b">Asorti Kodu</th>
                      <th className="text-left p-2 border-b">Durum</th>
                      <th className="text-left p-2 border-b">Hata</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((item, index) => (
                      <tr
                        key={index}
                        className={`border-b ${item.isValid ? "bg-green-50" : "bg-red-50"}`}
                      >
                        <td className="p-2">{item.row}</td>
                        <td className="p-2">{item.productCode}</td>
                        <td className="p-2">{item.assortmentCode}</td>
                        <td className="p-2">
                          {item.isValid ? (
                            <span className="text-green-600">✓ Geçerli</span>
                          ) : (
                            <span className="text-red-600">✗ Hatalı</span>
                          )}
                        </td>
                        <td className="p-2 text-red-600 text-xs">{item.error || "-"}</td>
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
              <li>• Asorti Kodu: Sistemde tanımlı asorti kodları</li>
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
                    <th className="text-left p-2 font-semibold">Asorti Kodu</th>
                    <th className="text-left p-2 font-semibold">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={index} className="border-b hover:bg-gray-50">
                      <td className="p-2">{item.productCode}</td>
                      <td className="p-2">{item.productName}</td>
                      <td className="p-2">{item.assortmentCode}</td>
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
