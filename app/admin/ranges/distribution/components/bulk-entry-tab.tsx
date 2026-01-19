"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, X, CheckCircle } from "lucide-react"
import { useSession } from "next-auth/react"

interface PreviewRow {
  row: number
  productCode: string
  rangeCode: string
  isValid: boolean
  error: string | null
}

export default function BulkEntryTab() {
  const { data: session } = useSession()
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [showPreview, setShowPreview] = useState(false)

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
    const fileInput = document.getElementById("file-upload-bulk-range") as HTMLInputElement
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
    try {
      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch("/api/product-ranges/bulk/validate", {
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

    if (!session?.seasonId) {
      alert("Sezon bilgisi bulunamadı. Lütfen önce bir sezon seçin.")
      return
    }

    if (!showPreview || preview.length === 0) {
      alert("Lütfen önce 'Önizleme Göster' butonuna tıklayarak dosyayı doğrulayın")
      return
    }

    const validRows = preview.filter((row) => row.isValid)
    if (validRows.length === 0) {
      alert("Yüklenecek geçerli satır bulunamadı. Lütfen dosyanızı kontrol edin.")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch(`/api/product-ranges/bulk?seasonId=${session.seasonId}`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        console.log("[Frontend] Bulk Upload Response:", data)
        console.log("[Frontend] Saved Count:", data.savedCount)
        console.log("[Frontend] Error Count:", data.errorCount)
        console.log("[Frontend] Results:", data.results)

        if (data.errors && data.errors.length > 0) {
          console.log("[Frontend] ERROR DETAILS:")
          data.errors.forEach((err: any, index: number) => {
            console.log(`  Error ${index + 1}: Row ${err.row}, Product Code: ${err.productCode}, Error: ${err.error}`)
          })
        }

        if (data.savedCount > 0) {
          alert(`${data.savedCount} ürün-aralık eşleşmesi başarıyla güncellendi.`)
        } else {
          alert("Hiçbir kayıt güncellenemedi. Lütfen dosyanızı kontrol edin.")
        }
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

  const validCount = preview.filter((p) => p.isValid).length
  const invalidCount = preview.filter((p) => !p.isValid).length

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dosya Aktar</CardTitle>
        <CardDescription>
          Şablon föy formatı kullanılarak toplu ürün-aralık dağılım dosyasını yükleyin
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-4">
            <label
              htmlFor="file-upload-bulk-range"
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
            >
              <Upload className="w-4 h-4" />
              {file ? "Farklı Dosya Seç" : "Dosya Seç"}
            </label>
            <input
              id="file-upload-bulk-range"
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              onChange={handleFileChange}
              className="hidden"
            />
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
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-md space-y-4">
            <div className="flex items-center gap-2 text-blue-700">
              <CheckCircle className="w-5 h-5" />
              <span className="font-medium">Dosya seçildi: {file.name}</span>
            </div>
            <div className="flex gap-3">
              <Button onClick={handleValidate} disabled={validating}>
                {validating ? "Önizleme yükleniyor..." : "Önizleme Göster"}
              </Button>
              {showPreview && (
                <Button
                  onClick={handleUpload}
                  disabled={uploading || validCount === 0}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {uploading ? "Kaydediliyor..." : `Tamam (${validCount} geçerli)`}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={handleCancel}>
                <X className="w-4 h-4 mr-2" />
                Vazgeç
              </Button>
            </div>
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
                    <th className="text-left p-2 border-b">Aralık Kodu</th>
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
                      <td className="p-2">{row.rangeCode}</td>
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
          <div className="p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm">
            Dosya geçerli! Kaydetmek için "Tamam" butonuna tıklayın.
          </div>
        )}

        <div className="mt-6 p-4 bg-blue-50 rounded-md">
          <h3 className="font-semibold mb-2">Şablon Föy Formatı:</h3>
          <ul className="text-sm text-gray-700 space-y-1">
            <li>• Ürün Kodu: Sistemde tanımlı ürün kodları</li>
            <li>• Aralık: Sistemde tanımlı aralık adları</li>
            <li>• Sezon Kodu: Sistemde tanımlı sezon kodları</li>
          </ul>
          <p className="text-xs text-gray-600 mt-2">
            Şablon dosyasını indirip örnek formatı görebilirsiniz.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
