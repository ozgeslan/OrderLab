"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, Save, Copy, X, CheckCircle } from "lucide-react"
import { useSession } from "next-auth/react"
import { MultiSelect } from "@/components/ui/multi-select"
import * as XLSX from "xlsx"

interface ProductRange {
  id: string
  product: {
    code: string
    name: string
  }
  range: {
    id: string
    name: string
  }
}

interface Range {
  id: string
  name: string
}

interface EditItem {
  id: string
  productCode: string
  productName: string
  currentRange: string
  newRange: string
}

export default function ProductRangeEditPage() {
  const { data: session } = useSession()
  const [productRanges, setProductRanges] = useState<ProductRange[]>([])
  const [ranges, setRanges] = useState<Range[]>([])
  const [editItems, setEditItems] = useState<EditItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [file, setFile] = useState<File | null>(null)
  
  // MultiSelect filters
  const [selectedProductCodes, setSelectedProductCodes] = useState<string[]>([])
  const [selectedProductNames, setSelectedProductNames] = useState<string[]>([])
  const [selectedCurrentRanges, setSelectedCurrentRanges] = useState<string[]>([])
  const [filterNewRange, setFilterNewRange] = useState<string[]>([])

  useEffect(() => {
    loadRanges()
  }, [])

  useEffect(() => {
    if (session?.seasonId) {
      loadProductRanges()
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

  const loadProductRanges = async () => {
    if (!session?.seasonId) return

    setLoading(true)
    try {
      const response = await fetch(`/api/product-ranges?seasonId=${session.seasonId}`)
      if (response.ok) {
        const data = await response.json()
        setProductRanges(data)
        setEditItems(
          data.map((pr: ProductRange) => ({
            id: pr.id,
            productCode: pr.product.code,
            productName: pr.product.name,
            currentRange: pr.range.name,
            newRange: pr.range.name,
          }))
        )
      }
    } catch (error) {
      console.error("Ürün-Aralık dağılım yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  // Unique values for filters
  const uniqueProductCodes = [...new Set(editItems.map((item) => item.productCode))].sort()
  const uniqueProductNames = [...new Set(editItems.map((item) => item.productName))].sort()
  const uniqueCurrentRanges = [...new Set(editItems.map((item) => item.currentRange))].sort()
  const uniqueNewRanges = [...new Set(editItems.map((item) => item.newRange))].sort()

  // Filtered edit items
  const filteredEditItems = editItems.filter((item) => {
    const matchesProductCode = 
      selectedProductCodes.length === 0 || selectedProductCodes.includes(item.productCode)
    const matchesProductName = 
      selectedProductNames.length === 0 || selectedProductNames.includes(item.productName)
    const matchesCurrentRange = 
      selectedCurrentRanges.length === 0 || selectedCurrentRanges.includes(item.currentRange)
    const matchesNewRange = 
      filterNewRange.length === 0 || filterNewRange.includes(item.newRange)
    
    return matchesProductCode && matchesProductName && matchesCurrentRange && matchesNewRange
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    const fileInput = document.getElementById("file-upload-edit") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleFileUpload = async () => {
    if (!file || !session?.seasonId) {
      setError("Sezon bilgisi bulunamadı veya dosya seçilmedi.")
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: "buffer" })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(worksheet) as any[]

      const updatedItems = [...editItems]

      for (const row of data) {
        const productCode = row["Ürün Kodu"] || row["Urun Kodu"] || row["Product Code"]
        const newRange = row["Aralık Kodu"] || row["Aralik Kodu"] || row["Range Code"] || row["Aralık"] || row["Düzenlenen Aralık"] || row["New Range"]

        if (!productCode || !newRange) continue

        const itemIndex = updatedItems.findIndex((item) => item.productCode === productCode.toString().trim())
        if (itemIndex !== -1) {
          const rangeExists = ranges.some((r) => r.name === newRange.toString().trim())
          if (rangeExists) {
            updatedItems[itemIndex].newRange = newRange.toString().trim()
          }
        }
      }

      setEditItems(updatedItems)
      setFile(null)
      setError("")
      const fileInput = document.getElementById("file-upload-edit") as HTMLInputElement
      if (fileInput) fileInput.value = ""
    } catch (error) {
      setError("Dosya okunurken bir hata oluştu")
    }
  }

  const handleDownloadTemplate = async () => {
    if (!session?.seasonId) {
      alert("Sezon bilgisi bulunamadı. Lütfen önce bir sezon seçin.")
      return
    }

    try {
      const response = await fetch(`/api/product-ranges/edit/template?seasonId=${session.seasonId}`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "urun-aralik-duzenleme-sablonu.xlsx"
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

  const handleCopyFirstRow = () => {
    if (filteredEditItems.length === 0) return

    const firstRowRange = filteredEditItems[0].newRange
    
    // Sadece filtrelenmiş (görüntülenen) satırları güncelle
    const filteredIds = new Set(filteredEditItems.map(item => item.id))
    const updatedItems = editItems.map((item) => {
      if (filteredIds.has(item.id)) {
        return { ...item, newRange: firstRowRange }
      }
      return item
    })

    setEditItems(updatedItems)
  }

  const handleUpdateRange = (itemId: string, newRange: string) => {
    const updatedItems = editItems.map((item) => {
      if (item.id === itemId) {
        return { ...item, newRange }
      }
      return item
    })
    setEditItems(updatedItems)
  }

  const handleSave = async () => {
    if (!session?.seasonId) {
      setError("Sezon bilgisi bulunamadı. Lütfen önce bir sezon seçin.")
      return
    }

    setLoading(true)
    setError("")

    try {
      const promises = editItems
        .filter((item) => item.currentRange !== item.newRange)
        .map(async (item) => {
          const range = ranges.find((r) => r.name === item.newRange)
          if (!range) {
            throw new Error(`Aralık bulunamadı: ${item.newRange}`)
          }

          return fetch(`/api/product-ranges/${item.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              rangeId: range.id,
            }),
          })
        })

      await Promise.all(promises)
      alert("Değişiklikler başarıyla kaydedildi!")
      loadProductRanges()
    } catch (error: any) {
      setError(error.message || "Kaydetme sırasında bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    // Değişiklikleri iptal et - mevcut aralıkları geri yükle
    setEditItems(
      productRanges.map((pr) => ({
        id: pr.id,
        productCode: pr.product.code,
        productName: pr.product.name,
        currentRange: pr.range.name,
        newRange: pr.range.name,
      }))
    )
    setError("")
    setSelectedProductCodes([])
    setSelectedProductNames([])
    setSelectedCurrentRanges([])
    setFilterNewRange([])
    setFile(null)
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Ürün-Aralık Düzenleme</h1>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Ürün-Aralık Dağılım Düzenleme</CardTitle>
              <CardDescription>Mevcut aralık dağılımlarını düzenleyin</CardDescription>
            </div>
            <div className="flex gap-2">
              <label
                htmlFor="file-upload-edit"
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
              >
                <Upload className="w-4 h-4" />
                {file ? "Farklı Dosya Seç" : "Dosya Seç"}
              </label>
              <input
                id="file-upload-edit"
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                onClick={handleDownloadTemplate}
                className="text-sm text-blue-600 hover:text-blue-800 underline flex items-center gap-1"
              >
                <Download className="w-4 h-4" />
                Şablon İndir
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {file && (
            <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-md space-y-4">
              <div className="flex items-center gap-2 text-blue-700">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">Dosya seçildi: {file.name}</span>
              </div>
              <div className="flex gap-3">
                <Button onClick={handleFileUpload} disabled={loading}>
                  {loading ? "Uygulanıyor..." : "Dosyayı Uygula"}
                </Button>
                <Button type="button" variant="outline" onClick={handleRemoveFile}>
                  <X className="w-4 h-4 mr-2" />
                  Vazgeç
                </Button>
              </div>
            </div>
          )}
          
          {loading && editItems.length === 0 ? (
            <div className="text-center py-8">Yükleniyor...</div>
          ) : filteredEditItems.length > 0 ? (
            <>
              <div className="mb-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyFirstRow}
                  className="mb-4"
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Kolonun İlk Satırındaki Değeri Diğer Satırlara Kopyala
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b bg-gray-100">
                      <th className="text-left p-2 font-semibold">Ürün Kodu</th>
                      <th className="text-left p-2 font-semibold">Ürün Adı</th>
                      <th className="text-left p-2 font-semibold">Mevcut Aralık</th>
                      <th className="text-left p-2 font-semibold">Düzenlenen Aralık</th>
                    </tr>
                    <tr className="border-b bg-gray-50">
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueProductCodes}
                          selected={selectedProductCodes}
                          onChange={setSelectedProductCodes}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueProductNames}
                          selected={selectedProductNames}
                          onChange={setSelectedProductNames}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueCurrentRanges}
                          selected={selectedCurrentRanges}
                          onChange={setSelectedCurrentRanges}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueNewRanges}
                          selected={filterNewRange}
                          onChange={setFilterNewRange}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEditItems.map((item) => (
                      <tr 
                        key={item.id} 
                        className={`border-b hover:bg-gray-50 ${item.currentRange !== item.newRange ? "bg-yellow-50" : ""}`}
                      >
                        <td className="p-2">{item.productCode}</td>
                        <td className="p-2">{item.productName}</td>
                        <td className="p-2">{item.currentRange}</td>
                        <td className="p-2">
                          <select
                            value={item.newRange}
                            onChange={(e) => handleUpdateRange(item.id, e.target.value)}
                            className="w-full px-2 py-1 border rounded"
                          >
                            {ranges.map((range) => (
                              <option key={range.id} value={range.name}>
                                {range.name}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                  {error}
                </div>
              )}

              <div className="mt-4 flex gap-3">
                <Button onClick={handleSave} disabled={loading}>
                  <Save className="w-4 h-4 mr-2" />
                  {loading ? "Kaydediliyor..." : "Kaydet"}
                </Button>
                <Button type="button" variant="outline" onClick={handleCancel}>
                  <X className="w-4 h-4 mr-2" />
                  Vazgeç
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-gray-500">
              {!session?.seasonId
                ? "Sezon bilgisi yükleniyor..."
                : selectedProductCodes.length > 0 || selectedProductNames.length > 0 || selectedCurrentRanges.length > 0 || filterNewRange.length > 0
                ? "Filtre kriterlerine uygun kayıt bulunamadı"
                : "Bu sezon için ürün-aralık dağılımı bulunamadı"}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
