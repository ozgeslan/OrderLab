"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Upload, Download, X } from "lucide-react"

interface SizeMapping {
  id: string
  gender: string
  sizeUS: string
  sizeEU: string
}

export default function SizeMatchingPage() {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [mappings, setMappings] = useState<SizeMapping[]>([])
  const [loading, setLoading] = useState(true)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    // Input'u da temizle
    const fileInput = document.getElementById("file-upload") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/assortments/size-mapping/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "beden-eslestirme-sablonu.xlsx"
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

  const handleUpload = async () => {
    if (!file) return

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch("/api/assortments/size-mapping", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        alert("Beden eşleştirme dosyası başarıyla yüklendi!")
        setFile(null)
        // Listeyi yenile
        fetchMappings()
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

  const fetchMappings = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/assortments/size-mapping")
      if (response.ok) {
        const data = await response.json()
        setMappings(data)
      }
    } catch (error) {
      console.error("Beden eşleştirme listesi yüklenirken hata:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMappings()
  }, [])

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Beden Eşleştirme</h1>

      <Card>
        <CardHeader>
          <CardTitle>Dosya Aktar</CardTitle>
          <CardDescription>
            Şablon föy formatı kullanılarak beden eşleştirme dosyasını yükleyin. Gender bazında US ve EU bedenleri eşleştirilir.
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
            <Button
              onClick={handleUpload}
              disabled={uploading}
              className="w-full sm:w-auto"
            >
              {uploading ? "Yükleniyor..." : "Dosyayı Aktar"}
            </Button>
          )}

          <div className="mt-6 p-4 bg-blue-50 rounded-md">
            <h3 className="font-semibold mb-2">Şablon Föy Formatı:</h3>
            <ul className="text-sm text-gray-700 space-y-1">
              <li>• Gender: Women, Men, Kids, Unisex</li>
              <li>• DimUS: US beden kodu (örn: K5, M, L, XL)</li>
              <li>• DimEU: EU beden kodu (örn: 21, 36, 37, 38)</li>
            </ul>
            <p className="text-xs text-gray-600 mt-2">
              Şablon dosyasını indirip örnek formatı görebilirsiniz.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Mevcut Beden Eşleştirmeleri</CardTitle>
          <CardDescription>
            Sistemde tanımlı tüm beden eşleştirmeleri
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Yükleniyor...</div>
          ) : mappings.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              Henüz beden eşleştirmesi tanımlanmamış.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left p-2 font-medium">Gender</th>
                    <th className="text-left p-2 font-medium">Beden US</th>
                    <th className="text-left p-2 font-medium">Beden EU</th>
                  </tr>
                </thead>
                <tbody>
                  {mappings.map((mapping) => (
                    <tr
                      key={mapping.id}
                      className="border-b hover:bg-gray-50"
                    >
                      <td className="p-2">{mapping.gender}</td>
                      <td className="p-2">{mapping.sizeUS}</td>
                      <td className="p-2">{mapping.sizeEU}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
