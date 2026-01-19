"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, X, CheckCircle } from "lucide-react"
import { useRouter } from "next/navigation"

interface PreviewRow {
  row: number
  code: string
  status: string
  sizeUS: string
  quantity: number | string
  isValid: boolean
  error: string | null
}

export default function BulkAssortmentEntryPage() {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([])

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
    const fileInput = document.getElementById("file-upload") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/assortments/bulk/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "toplu-asorti-giris-sablonu.xlsx"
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

      const response = await fetch("/api/assortments/bulk/validate", {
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

      const response = await fetch("/api/assortments/bulk", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        if (data.errors && data.errors.length > 0) {
          alert(`Bazı satırlar hatalı. ${data.results?.length || 0} asorti başarıyla eklendi.`)
        } else {
          alert("Toplu asorti girişi başarıyla tamamlandı!")
        }
        router.push("/admin/assortments/list")
      } else {
        const error = await response.json()
        alert(`Hata: ${error.message || "Dosya yüklenirken bir hata oluştu"}`)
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
    <div>
      <h1 className="text-3xl font-bold mb-6">Toplu Asorti Girişi</h1>

      <Card>
        <CardHeader>
          <CardTitle>Dosya Aktar</CardTitle>
          <CardDescription>
            Şablon föy formatı kullanılarak toplu asorti giriş dosyasını yükleyin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4">
              <label
                htmlFor="file-upload"
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
              >
                <Upload className="w-4 h-4" />
                Dosya Seç
              </label>
              <input
                id="file-upload"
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
              <Button
                onClick={handleValidate}
                disabled={validating}
                className="w-full sm:w-auto"
              >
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
                  <span className="text-green-600 font-medium">
                    Geçerli: {validCount}
                  </span>
                  <span className="text-red-600 font-medium">
                    Hatalı: {invalidCount}
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left p-2 border-b">Satır</th>
                      <th className="text-left p-2 border-b">Asorti Kodu</th>
                      <th className="text-left p-2 border-b">Statü</th>
                      <th className="text-left p-2 border-b">Beden US</th>
                      <th className="text-left p-2 border-b">Miktar</th>
                      <th className="text-left p-2 border-b">Durum</th>
                      <th className="text-left p-2 border-b">Hata</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, index) => (
                      <tr
                        key={index}
                        className={`border-b ${
                          row.isValid
                            ? "bg-green-50 hover:bg-green-100"
                            : "bg-red-50 hover:bg-red-100"
                        }`}
                      >
                        <td className="p-2">{row.row}</td>
                        <td className="p-2">{row.code}</td>
                        <td className="p-2">{row.status}</td>
                        <td className="p-2">{row.sizeUS}</td>
                        <td className="p-2">{row.quantity}</td>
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

          {showPreview && invalidCount === 0 && validCount > 0 && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm mt-4">
              Dosya geçerli! Kaydetmek için "Kaydet" butonuna tıklayın.
            </div>
          )}

          <div className="mt-6 p-4 bg-blue-50 rounded-md">
            <h3 className="font-semibold mb-2">Şablon Föy Formatı:</h3>
            <ul className="text-sm text-gray-700 space-y-1">
              <li>• Asorti Kodu: Asorti kodunu belirtir (maksimum 20 karakter, zorunlu)</li>
              <li>• Statü: Aktif veya Pasif (varsayılan: Aktif)</li>
              <li>• Beden US: US beden kodu (zorunlu)</li>
              <li>• Miktar: Beden için miktar (0'dan büyük, zorunlu)</li>
            </ul>
            <p className="text-xs text-gray-600 mt-2">
              Şablon dosyasını indirip örnek formatı görebilirsiniz.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
