"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, X, CheckCircle } from "lucide-react"

interface PreviewRow {
  row: number
  name: string
  attribute: string
  description: string
  isValid: boolean
  error: string | null
}

interface Step1ContentProps {
  onComplete?: () => void
}

interface SavedRecord {
  id: string
  name: string
  attribute: string
  description: string | null
  createdAt: string
  updatedAt: string
}

export default function Step1Content({ onComplete }: Step1ContentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([])
  const [savedRecords, setSavedRecords] = useState<SavedRecord[]>([])
  const [loadingRecords, setLoadingRecords] = useState(false)

  const loadSavedRecords = async () => {
    setLoadingRecords(true)
    try {
      const response = await fetch("/api/products/upload/step1/list")
      if (response.ok) {
        const data = await response.json()
        setSavedRecords(data)
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error("API hatası:", errorData)
        // Hata durumunda boş array set et, böylece UI çökmez
        setSavedRecords([])
      }
    } catch (error) {
      console.error("Kayıtlar yüklenirken hata:", error)
      // Hata durumunda boş array set et, böylece UI çökmez
      setSavedRecords([])
    } finally {
      setLoadingRecords(false)
    }
  }

  useEffect(() => {
    loadSavedRecords()
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setPreview([])
      setShowPreview(false)
      setErrors([])
      setValidating(false)
      setUploading(false)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setPreview([])
    setShowPreview(false)
    setErrors([])
    const fileInput = document.getElementById("file-upload-step1") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/products/upload/step1/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "feature_dictionary_template.xlsx"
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

      const response = await fetch("/api/products/upload/step1/validate", {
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

      const response = await fetch("/api/products/upload/step1", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        if (data.errors && data.errors.length > 0) {
          alert(`${data.savedCount} adet ürün özelliği başarıyla yüklendi. ${data.errorCount} adet hatalı satır atlandı.`)
        } else {
          alert(`${data.savedCount} adet ürün özelliği başarıyla yüklendi!`)
        }
        // Reset
        setFile(null)
        setPreview([])
        setShowPreview(false)
        setErrors([])
        const fileInput = document.getElementById("file-upload-step1") as HTMLInputElement
        if (fileInput) {
          fileInput.value = ""
        }
        // Kaydedilen kayıtları yeniden yükle
        await loadSavedRecords()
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tanımlar ve Özellikler Yükleme</CardTitle>
        <CardDescription>
          Ürün özellikleri sözlüğünü (Feature Dictionary) Excel ile yükleyin. Name alanı sadece PACE, DISTANCE,
          SURFACE, RUNNER değerlerinden biri olabilir.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-4">
            <label
              htmlFor="file-upload-step1"
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
            >
              <Upload className="w-4 h-4" />
              Dosya Seç
            </label>
            <input
              id="file-upload-step1"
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
            className="text-sm text-blue-600 hover:text-blue-800 underline text-left"
          >
            Örnek şablon için tıklayınız.
          </button>
        </div>

        {file && (
          <div className="flex gap-3">
            <Button onClick={handleValidate} disabled={validating} className="w-full sm:w-auto">
              {validating ? "Önizleme yükleniyor..." : "Önizleme Göster"}
            </Button>
            {showPreview && (
              <Button
                onClick={handleUpload}
                disabled={uploading || validCount === 0}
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
                    <th className="text-left p-2 border-b">Name</th>
                    <th className="text-left p-2 border-b">Attribute</th>
                    <th className="text-left p-2 border-b">Description</th>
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
                      <td className="p-2">{row.name}</td>
                      <td className="p-2">{row.attribute}</td>
                      <td className="p-2">{row.description}</td>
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

        {/* Kaydedilen Kayıtlar */}
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Kaydedilen Ürün Özellikleri</h3>
            <Button
              onClick={loadSavedRecords}
              disabled={loadingRecords}
              variant="outline"
              size="sm"
            >
              {loadingRecords ? "Yükleniyor..." : "Yenile"}
            </Button>
          </div>
          {loadingRecords ? (
            <div className="text-center py-4 text-muted-foreground">Yükleniyor...</div>
          ) : savedRecords.length > 0 ? (
            <div className="overflow-x-auto border rounded-md">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left p-2 border-b">Name</th>
                    <th className="text-left p-2 border-b">Attribute</th>
                    <th className="text-left p-2 border-b">Description</th>
                    <th className="text-left p-2 border-b">Güncelleme Tarihi</th>
                  </tr>
                </thead>
                <tbody>
                  {savedRecords.map((record) => (
                    <tr key={record.id} className="border-b hover:bg-gray-50">
                      <td className="p-2 font-medium">{record.name}</td>
                      <td className="p-2">{record.attribute}</td>
                      <td className="p-2">{record.description || "-"}</td>
                      <td className="p-2 text-xs text-gray-500">
                        {new Date(record.updatedAt).toLocaleString("tr-TR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-4 text-muted-foreground border rounded-md">
              Henüz kayıtlı ürün özelliği bulunmamaktadır.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
