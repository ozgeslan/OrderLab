"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, X, CheckCircle } from "lucide-react"
import { useRouter } from "next/navigation"

interface ValidationError {
  row: number
  message: string
}

interface PreviewRow {
  row: number
  name: string
  description: string
  status: string
  sizes: string
  isValid: boolean
  error: string | null
}

export default function RangeBulkEntryPage() {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [errors, setErrors] = useState<ValidationError[]>([])
  const [valid, setValid] = useState<boolean | null>(null)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [showPreview, setShowPreview] = useState(false)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setErrors([])
      setValid(null)
      setPreview([])
      setShowPreview(false)
      setValidating(false)
      setUploading(false)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setErrors([])
    setValid(null)
    setPreview([])
    setShowPreview(false)
    const fileInput = document.getElementById("file-upload") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/ranges/bulk/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "aralik-giris-sablonu.xlsx"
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

      const response = await fetch("/api/ranges/bulk/validate", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setErrors(data.errors || [])
        setValid(data.valid)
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

  const handleSave = async () => {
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

      const response = await fetch("/api/ranges/bulk", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        if (data.errors && data.errors.length > 0) {
          setErrors(data.errors)
          alert(`Bazı satırlar hatalı. ${data.results?.length || 0} aralık başarıyla eklendi.`)
        } else {
          alert("Tüm aralıklar başarıyla eklendi!")
          router.push("/admin/ranges/list")
        }
      } else {
        const data = await response.json()
        if (data.errors) {
          setErrors(data.errors)
          alert("Dosya yüklenirken hatalar oluştu")
        } else {
          alert("Dosya yüklenirken bir hata oluştu")
        }
      }
    } catch (error) {
      alert("Dosya yüklenirken bir hata oluştu")
    } finally {
      setUploading(false)
    }
  }

  const handleCancel = () => {
    setFile(null)
    setErrors([])
    setValid(null)
    setPreview([])
    setShowPreview(false)
    const fileInput = document.getElementById("file-upload") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const validCount = preview.filter((p) => p.isValid).length
  const invalidCount = preview.filter((p) => !p.isValid).length

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Toplu Aralık Girişi</h1>

      <Card>
        <CardHeader>
          <CardTitle>Dosya Aktar</CardTitle>
          <CardDescription>
            Şablon föy formatı kullanılarak toplu aralık giriş dosyasını yükleyin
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
              Örnek şablon için tıklayınız
            </button>
          </div>

          {file && (
            <div className="flex gap-3">
              <Button onClick={handleValidate} disabled={validating}>
                {validating ? "Önizleme yükleniyor..." : "Önizleme Göster"}
              </Button>
              {showPreview && (
                <Button 
                  onClick={handleSave} 
                  disabled={uploading || validCount === 0}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {uploading ? "Kaydediliyor..." : `Kaydet (${validCount} geçerli)`}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={handleCancel}>
                <X className="w-4 h-4 mr-2" />
                Vazgeç
              </Button>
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
                      <th className="text-left p-2 border-b">Aralık Kodu</th>
                      <th className="text-left p-2 border-b">Açıklama</th>
                      <th className="text-left p-2 border-b">Statü</th>
                      <th className="text-left p-2 border-b">Beden US</th>
                      <th className="text-left p-2 border-b">Durum</th>
                      <th className="text-left p-2 border-b">Hata</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, index) => (
                      <tr
                        key={index}
                        className={`border-b ${
                          row.isValid && !row.error
                            ? "bg-green-50 hover:bg-green-100"
                            : row.isValid && row.error
                            ? "bg-yellow-50 hover:bg-yellow-100"
                            : "bg-red-50 hover:bg-red-100"
                        }`}
                      >
                        <td className="p-2">{row.row}</td>
                        <td className="p-2">{row.name}</td>
                        <td className="p-2">{row.description || "-"}</td>
                        <td className="p-2">{row.status}</td>
                        <td className="p-2">{row.sizes}</td>
                        <td className="p-2">
                          {row.isValid && !row.error ? (
                            <span className="text-green-600 font-medium">✓ Geçerli</span>
                          ) : row.isValid && row.error ? (
                            <span className="text-yellow-600 font-medium">⚠ Uyarı</span>
                          ) : (
                            <span className="text-red-600 font-medium">✗ Hatalı</span>
                          )}
                        </td>
                        <td className={`p-2 ${row.isValid && row.error ? "text-yellow-700" : "text-red-600"}`}>
                          {row.error || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {showPreview && valid === true && errors.length === 0 && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm mt-4">
              Dosya geçerli! Kaydetmek için "Tamam" butonuna tıklayın.
            </div>
          )}

          <div className="mt-6 p-4 bg-blue-50 rounded-md">
            <h3 className="font-semibold mb-2">Şablon Föy Formatı:</h3>
            <ul className="text-sm text-gray-700 space-y-1">
              <li>• Aralık Kodu: Maksimum 20 karakter, zorunlu</li>
              <li>• Aralık Açıklaması: Maksimum 100 karakter, opsiyonel</li>
              <li>• Statü: 0 (Pasif) veya 1 (Aktif), zorunlu</li>
              <li>• Beden US: Virgülle ayrılmış bedenler (örn: S,M,L), zorunlu</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
