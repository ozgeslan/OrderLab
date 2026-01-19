"use client"

import { useState, useEffect } from "react"
import { X, Upload, FileText, Download, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface GuideUploadDialogProps {
  open: boolean
  onClose: () => void
}

interface GuideFile {
  id: string
  name: string
  url: string
  uploadedAt: string
}

export default function GuideUploadDialog({
  open,
  onClose,
}: GuideUploadDialogProps) {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [guides, setGuides] = useState<GuideFile[]>([])

  useEffect(() => {
    if (open) {
      loadGuides()
    }
  }, [open])

  if (!open) return null

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      // Sadece PDF ve DOC/DOCX dosyalarına izin ver
      const allowedTypes = [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ]
      if (!allowedTypes.includes(selectedFile.type)) {
        setError("Sadece PDF ve Word dosyaları yüklenebilir")
        return
      }
      if (selectedFile.size > 10 * 1024 * 1024) {
        // 10MB limit
        setError("Dosya boyutu 10MB'dan küçük olmalıdır")
        return
      }
      setFile(selectedFile)
      setError("")
    }
  }

  const handleUpload = async () => {
    if (!file) {
      setError("Lütfen bir dosya seçin")
      return
    }

    setUploading(true)
    setError("")
    setSuccess("")

    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("type", "guide")

      const response = await fetch("/api/admin/upload-guide", {
        method: "POST",
        body: formData,
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess("Kılavuz başarıyla yüklendi!")
        setFile(null)
        // Reset file input
        const fileInput = document.getElementById("guide-file-input") as HTMLInputElement
        if (fileInput) {
          fileInput.value = ""
        }
        loadGuides()
        setTimeout(() => {
          setSuccess("")
        }, 3000)
      } else {
        setError(data.error || "Dosya yüklenirken bir hata oluştu")
      }
    } catch (error) {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.")
    } finally {
      setUploading(false)
    }
  }

  const loadGuides = async () => {
    try {
      const response = await fetch("/api/admin/guides")
      if (response.ok) {
        const data = await response.json()
        setGuides(data)
      }
    } catch (error) {
      console.error("Kılavuzlar yüklenirken hata:", error)
    }
  }

  const handleDelete = async (guideId: string) => {
    if (!confirm("Bu kılavuzu silmek istediğinize emin misiniz?")) {
      return
    }

    try {
      const response = await fetch(`/api/admin/guides/${guideId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        setSuccess("Kılavuz başarıyla silindi!")
        loadGuides()
        setTimeout(() => {
          setSuccess("")
        }, 3000)
      } else {
        setError("Kılavuz silinirken bir hata oluştu")
      }
    } catch (error) {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.")
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <Card className="w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Admin Kılavuz Yönetimi</CardTitle>
            <CardDescription>Kılavuz dosyalarını yükleyin ve yönetin</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Yükleme Bölümü */}
          <div className="space-y-4 border-b pb-4">
            <h3 className="font-medium">Yeni Kılavuz Yükle</h3>
            <div className="flex gap-4">
              <div className="flex-1">
                <input
                  id="guide-file-input"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleFileSelect}
                  className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>
              <Button
                onClick={handleUpload}
                disabled={!file || uploading}
                className="flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                {uploading ? "Yükleniyor..." : "Yükle"}
              </Button>
            </div>
            {file && (
              <p className="text-sm text-gray-600">
                Seçilen dosya: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
              </p>
            )}
          </div>

          {/* Hata/Başarı Mesajları */}
          {error && (
            <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md border border-red-200">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3 text-sm text-green-600 bg-green-50 rounded-md border border-green-200">
              {success}
            </div>
          )}

          {/* Mevcut Kılavuzlar Listesi */}
          <div className="space-y-4">
            <h3 className="font-medium">Mevcut Kılavuzlar</h3>
            {guides.length === 0 ? (
              <p className="text-sm text-gray-500">Henüz kılavuz yüklenmemiş</p>
            ) : (
              <div className="space-y-2">
                {guides.map((guide) => (
                  <div
                    key={guide.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-md border"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-gray-500" />
                      <div>
                        <p className="font-medium text-sm">{guide.name}</p>
                        <p className="text-xs text-gray-500">
                          {new Date(guide.uploadedAt).toLocaleDateString("tr-TR")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.open(guide.url, "_blank")}
                        className="flex items-center gap-2"
                      >
                        <Download className="w-4 h-4" />
                        İndir
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(guide.id)}
                        className="flex items-center gap-2 text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                        Sil
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Kapat
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

