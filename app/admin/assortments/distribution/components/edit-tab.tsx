"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, Save, Copy, X, CheckCircle } from "lucide-react"
import { useSession } from "next-auth/react"
import { MultiSelect } from "@/components/ui/multi-select"
import * as XLSX from "xlsx"

interface ProductAssortment {
  id: string
  product: {
    id: string
    code: string
    name: string
  }
  assortment: {
    id: string
    code: string
  }
}

interface Assortment {
  id: string
  code: string
}

interface EditItem {
  id: string
  productCode: string
  productName: string
  currentAssortment: string
  newAssortment: string
}

export default function EditTab() {
  const { data: session } = useSession()
  const [productAssortments, setProductAssortments] = useState<ProductAssortment[]>([])
  const [assortments, setAssortments] = useState<Assortment[]>([])
  const [editItems, setEditItems] = useState<EditItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [file, setFile] = useState<File | null>(null)
  
  // Filter states
  const [selectedProductCodes, setSelectedProductCodes] = useState<string[]>([])
  const [selectedProductNames, setSelectedProductNames] = useState<string[]>([])
  const [selectedAssortmentCodes, setSelectedAssortmentCodes] = useState<string[]>([])

  useEffect(() => {
    loadAssortments()
    if (session?.seasonId) {
      loadProductAssortments()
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

  const loadProductAssortments = async () => {
    if (!session?.seasonId) return

    setLoading(true)
    try {
      const response = await fetch(`/api/product-assortments?seasonId=${session.seasonId}`)
      if (response.ok) {
        const data = await response.json()
        setProductAssortments(Array.isArray(data) ? data : [])
        setEditItems(
          (Array.isArray(data) ? data : []).map((pa: ProductAssortment) => ({
            id: pa.id,
            productCode: pa.product.code,
            productName: pa.product.name,
            currentAssortment: pa.assortment.code,
            newAssortment: pa.assortment.code,
          }))
        )
      }
    } catch (error) {
      console.error("Ürün-Asorti dağılım yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  // Unique values for filters
  const uniqueProductCodes = [...new Set(productAssortments.map((pa) => pa.product.code))]
  const uniqueProductNames = [...new Set(productAssortments.map((pa) => pa.product.name))]
  const uniqueAssortmentCodes = [...new Set(productAssortments.map((pa) => pa.assortment.code))]
  const uniqueNewAssortmentCodes = [...new Set(editItems.map((item) => item.newAssortment))]

  // Filter for new assortment
  const [filterNewAssortment, setFilterNewAssortment] = useState<string[]>([])

  // Filtered edit items
  const filteredEditItems = editItems.filter((item) => {
    const matchesProductCode = 
      selectedProductCodes.length === 0 || selectedProductCodes.includes(item.productCode)
    const matchesProductName = 
      selectedProductNames.length === 0 || selectedProductNames.includes(item.productName)
    const matchesAssortmentCode = 
      selectedAssortmentCodes.length === 0 || selectedAssortmentCodes.includes(item.currentAssortment)
    const matchesNewAssortment = 
      filterNewAssortment.length === 0 || filterNewAssortment.includes(item.newAssortment)
    
    return matchesProductCode && matchesProductName && matchesAssortmentCode && matchesNewAssortment
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    const fileInput = document.getElementById("file-upload-assortment-edit") as HTMLInputElement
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
        const newAssortment = row["Asorti Kodu"] || row["Asorti"] || row["Assortment Code"]

        if (!productCode || !newAssortment) continue

        const itemIndex = updatedItems.findIndex((item) => item.productCode === productCode.toString().trim())
        if (itemIndex !== -1) {
          const assortmentExists = assortments.some((a) => a.code === newAssortment.toString().trim())
          if (assortmentExists) {
            updatedItems[itemIndex].newAssortment = newAssortment.toString().trim()
          }
        }
      }

      setEditItems(updatedItems)
      setFile(null)
      setError("")
      const fileInput = document.getElementById("file-upload-assortment-edit") as HTMLInputElement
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
      const response = await fetch(`/api/product-assortments/edit/template?seasonId=${session.seasonId}`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "urun-asorti-duzenleme-sablonu.xlsx"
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

    const firstRowAssortment = filteredEditItems[0].newAssortment
    
    // Sadece filtrelenmiş (görüntülenen) satırları güncelle
    const filteredIds = new Set(filteredEditItems.map(item => item.id))
    const updatedItems = editItems.map((item) => {
      if (filteredIds.has(item.id)) {
        return { ...item, newAssortment: firstRowAssortment }
      }
      return item
    })

    setEditItems(updatedItems)
  }

  const handleUpdateAssortment = (itemId: string, newAssortment: string) => {
    const updatedItems = editItems.map((item) => {
      if (item.id === itemId) {
        return { ...item, newAssortment }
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

    // Sadece değişen satırları kaydet
    const changedItems = editItems.filter((item) => item.currentAssortment !== item.newAssortment)

    if (changedItems.length === 0) {
      setError("Kaydedilecek değişiklik bulunamadı.")
      return
    }

    setLoading(true)
    setError("")

    try {
      const promises = changedItems.map(async (item) => {
        const assortment = assortments.find((a) => a.code === item.newAssortment)
        if (!assortment) {
          throw new Error(`Asorti bulunamadı: ${item.newAssortment}`)
        }

        return fetch(`/api/product-assortments/${item.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assortmentId: assortment.id,
          }),
        })
      })

      await Promise.all(promises)
      alert(`${changedItems.length} değişiklik başarıyla kaydedildi!`)
      loadProductAssortments()
    } catch (error: any) {
      setError(error.message || "Kaydetme sırasında bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    // Değişiklikleri iptal et - mevcut asortileri geri yükle
    setEditItems(
      productAssortments.map((pa) => ({
        id: pa.id,
        productCode: pa.product.code,
        productName: pa.product.name,
        currentAssortment: pa.assortment.code,
        newAssortment: pa.assortment.code,
      }))
    )
    setError("")
    setSelectedProductCodes([])
    setSelectedProductNames([])
    setSelectedAssortmentCodes([])
    setFilterNewAssortment([])
    setFile(null)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Ürün-Asorti Düzenleme</CardTitle>
          <CardDescription>
            Mevcut ürün-asorti dağılımlarını düzenleyin. Filtreler ile listeleyin, dosya ile toplu güncelleme yapın.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* File Upload */}
          <div className="flex items-center gap-4">
            <label
              htmlFor="file-upload-assortment-edit"
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
            >
              <Upload className="w-4 h-4" />
              {file ? "Farklı Dosya Seç" : "Dosya Seç"}
            </label>
            <input
              id="file-upload-assortment-edit"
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

          {file && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-md space-y-4">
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

          {/* Copy First Row Button */}
          {filteredEditItems.length > 0 && (
            <div>
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyFirstRow}
              >
                <Copy className="w-4 h-4 mr-2" />
                Kolonun İlk Satırındaki Değeri Diğer Satırlara Kopyala
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ürün-Asorti Listesi ({filteredEditItems.length} kayıt)</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && editItems.length === 0 ? (
            <div className="text-center py-8">Yükleniyor...</div>
          ) : filteredEditItems.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-gray-100">
                    <th className="text-left p-2 font-semibold">Item Kodu</th>
                    <th className="text-left p-2 font-semibold">Style Name</th>
                    <th className="text-left p-2 font-semibold">Asorti Kodu</th>
                    <th className="text-left p-2 font-semibold">Düzenlenen Asorti</th>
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
                        options={uniqueAssortmentCodes}
                        selected={selectedAssortmentCodes}
                        onChange={setSelectedAssortmentCodes}
                        placeholder="Filtrele..."
                        className="w-full"
                      />
                    </th>
                    <th className="text-left p-2">
                      <MultiSelect
                        options={uniqueNewAssortmentCodes}
                        selected={filterNewAssortment}
                        onChange={setFilterNewAssortment}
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
                        className={`border-b hover:bg-gray-50 ${item.currentAssortment !== item.newAssortment ? "bg-yellow-50" : ""}`}
                      >
                        <td className="p-2">{item.productCode}</td>
                        <td className="p-2">{item.productName}</td>
                        <td className="p-2">{item.currentAssortment}</td>
                        <td className="p-2">
                          <select
                            value={item.newAssortment}
                            onChange={(e) => handleUpdateAssortment(item.id, e.target.value)}
                            className="w-full px-2 py-1 border rounded"
                          >
                            {assortments.map((assortment) => (
                              <option key={assortment.id} value={assortment.code}>
                                {assortment.code}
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
                : selectedProductCodes.length > 0 || selectedProductNames.length > 0 || selectedAssortmentCodes.length > 0 || filterNewAssortment.length > 0
                ? "Filtre kriterlerine uygun kayıt bulunamadı"
                : "Bu sezon için ürün-asorti dağılımı bulunamadı"}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
