"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Upload, Image as ImageIcon } from "lucide-react"
import Image from "next/image"

export default function LoginDesignTab() {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [currentBackground, setCurrentBackground] = useState<string | null>(null)

  useEffect(() => {
    loadCurrentBackground()
  }, [])

  const loadCurrentBackground = async () => {
    try {
      const response = await fetch("/api/admin/design/login-background")
      if (response.ok) {
        const data = await response.json()
        if (data && data.imageUrl) {
          setCurrentBackground(data.imageUrl)
        }
      }
    } catch (error) {
      console.error("Arka plan yüklenirken hata:", error)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      if (!selectedFile.type.startsWith("image/")) {
        setError("Sadece görsel dosyaları yüklenebilir")
        return
      }
      if (selectedFile.size > 5 * 1024 * 1024) {
        setError("Dosya boyutu 5MB'dan küçük olmalıdır")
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
      formData.append("type", "login-background")

      const response = await fetch("/api/admin/design/upload-login-background", {
        method: "POST",
        body: formData,
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess("Giriş ekranı arka planı başarıyla güncellendi!")
        setFile(null)
        const fileInput = document.getElementById("login-bg-input") as HTMLInputElement
        if (fileInput) {
          fileInput.value = ""
        }
        loadCurrentBackground()
        setTimeout(() => setSuccess(""), 3000)
      } else {
        const errorMessage = data.error || data.details || "Dosya yüklenirken bir hata oluştu"
        setError(errorMessage)
        console.error("Upload error:", data)
      }
    } catch (error: any) {
      console.error("Upload exception:", error)
      setError(`Bir hata oluştu: ${error.message || "Lütfen tekrar deneyin."}`)
    } finally {
      setUploading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Giriş Ekranı Arka Plan Görseli</CardTitle>
        <CardDescription>
          Giriş ekranında kullanılacak arka plan görselini yükleyin veya değiştirin
          <br />
          <span className="text-xs text-gray-500 mt-1 block">
            Önerilen ölçüler: 1920x1080 px (16:9 oran) - Maksimum dosya boyutu: 5MB
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Mevcut Görsel */}
        {currentBackground && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Mevcut Arka Plan</label>
            <div className="relative w-full h-64 border rounded-lg overflow-hidden bg-gray-100">
              <Image
                src={currentBackground}
                alt="Mevcut arka plan"
                fill
                className="object-cover"
              />
            </div>
          </div>
        )}

        {/* Yükleme Bölümü */}
        <div className="space-y-4">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
            <p className="text-sm text-blue-800 font-medium mb-2">📐 Görsel Ölçü Bilgisi</p>
            <div className="text-xs text-blue-700 space-y-1">
              <p>
                <strong>Önerilen ölçüler:</strong> 1920x1080 px (16:9 oran)
              </p>
              <p>
                <strong>Alternatif ölçüler:</strong> 2560x1440 px veya 3840x2160 px
              </p>
              <p>
                <strong>Maksimum dosya boyutu:</strong> 5MB
              </p>
              <p>
                <strong>Desteklenen formatlar:</strong> JPG, PNG, WebP
              </p>
            </div>
          </div>
          
          <div className="flex gap-4">
            <div className="flex-1">
              <input
                id="login-bg-input"
                type="file"
                accept="image/*"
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
      </CardContent>
    </Card>
  )
}

