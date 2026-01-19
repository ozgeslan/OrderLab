"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Upload, Save, X, ChevronDown, Trash2, Download } from "lucide-react"
import { useRouter } from "next/navigation"
import * as XLSX from "xlsx"

interface RangeItem {
  id?: string
  sizeUS: string
}

interface Range {
  id: string
  name: string
  description: string | null
  status: string
  items: RangeItem[]
}

export default function RangeEditPage() {
  const router = useRouter()
  const [ranges, setRanges] = useState<Range[]>([])
  const [selectedId, setSelectedId] = useState("")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [status, setStatus] = useState("Aktif")
  const [selectedSizes, setSelectedSizes] = useState<string[]>([])
  const [availableSizes, setAvailableSizes] = useState<string[]>([])
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  const [warning, setWarning] = useState<{ message: string; existingRangeName: string } | null>(null)
  const [pendingData, setPendingData] = useState<any>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchRanges()
    fetch("/api/sizes")
      .then((res) => res.json())
      .then((data) => setAvailableSizes(data))
      .catch(() => setAvailableSizes(["XS", "S", "M", "L", "XL", "XXL"]))
  }, [])

  // Dropdown dışına tıklandığında kapat
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  useEffect(() => {
    if (selectedId && ranges.length > 0) {
      const selected = ranges.find((r) => r.id === selectedId)
      if (selected) {
        setName(selected.name || "")
        setDescription(selected.description ?? "")
        setStatus(selected.status || "Aktif")
        setSelectedSizes(selected.items?.map((item) => item.sizeUS) || [])
      }
    } else if (!selectedId) {
      setName("")
      setDescription("")
      setStatus("Aktif")
      setSelectedSizes([])
    }
    setError("")
    setWarning(null)
    setPendingData(null)
  }, [selectedId, ranges])

  // Kod, açıklama, statü veya bedenler değiştiğinde uyarıları temizle
  useEffect(() => {
    setError("")
    setWarning(null)
    setPendingData(null)
  }, [name, description, status, selectedSizes])

  const fetchRanges = async () => {
    try {
      const response = await fetch("/api/ranges")
      if (response.ok) {
        const data = await response.json()
        setRanges(data)
      }
    } catch (error) {
      console.error("Aralık listesi yüklenirken hata:", error)
    }
  }

  const handleSizeSelection = (size: string) => {
    if (selectedSizes.includes(size)) {
      setSelectedSizes(selectedSizes.filter((s) => s !== size))
    } else {
      setSelectedSizes([...selectedSizes, size])
    }
    setError("")
    setWarning(null)
    setPendingData(null)
  }

  const removeSize = (size: string) => {
    setSelectedSizes(selectedSizes.filter((s) => s !== size))
    setError("")
    setWarning(null)
    setPendingData(null)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!selectedId) {
      alert("Lütfen önce bir aralık seçin")
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: "buffer" })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(worksheet) as any[]

      const row = data[0] // İlk satırı al
      if (row) {
        if (row["Düzenlenen Aralık"] || row["New Range"] || row["Aralık Adı"]) {
          setName((row["Düzenlenen Aralık"] || row["New Range"] || row["Aralık Adı"])?.toString().trim() || name)
        }
        if (row["Açıklama"] || row["Description"]) {
          setDescription((row["Açıklama"] || row["Description"])?.toString().trim() || description)
        }
        if (row["Statü"] || row["Status"]) {
          setStatus((row["Statü"] || row["Status"])?.toString().trim() || status)
        }
        if (row["Beden US"] || row["Size US"] || row["Sizes"]) {
          const sizesStr = (row["Beden US"] || row["Size US"] || row["Sizes"])?.toString() || ""
          const sizes = sizesStr.split(",").map((s: string) => s.trim()).filter((s: string) => s)
          if (sizes.length > 0) {
            setSelectedSizes(sizes)
          }
        }
      }
      setError("")
    } catch (error) {
      setError("Dosya okunurken bir hata oluştu")
    }
  }

  const handleDownloadTemplate = async () => {
    if (!selectedId) {
      alert("Lütfen önce bir aralık seçin")
      return
    }

    try {
      const selected = ranges.find((r) => r.id === selectedId)
      if (!selected) return

      // Şablon oluştur
      const data = [
        ["Aralık Kodu", "Düzenlenen Aralık", "Açıklama", "Statü", "Beden US"],
        [selected.id, selected.name, selected.description || "", selected.status, selected.items.map((i) => i.sizeUS).join(",")],
      ]

      const worksheet = XLSX.utils.aoa_to_sheet(data)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, "Aralık Düzenleme")

      const excelBuffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" })
      const blob = new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "aralik-duzenleme-sablonu.xlsx"
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      alert("Şablon indirilirken bir hata oluştu")
    }
  }

  const handleSave = async () => {
    if (!selectedId) {
      alert("Lütfen bir aralık seçin")
      return
    }

    setError("")

    // Validasyonlar
    if (!name.trim()) {
      setError("Aralık adı zorunludur")
      return
    }

    const trimmedName = name.trim()
    if (trimmedName.length > 20) {
      setError("Aralık kodu en fazla 20 karakter olabilir")
      return
    }

    if (description.length > 100) {
      setError("Aralık açıklaması en fazla 100 karakter olabilir")
      return
    }

    if (selectedSizes.length === 0) {
      setError("En az bir beden seçilmelidir")
      return
    }

    // Aynı isim kontrolü (kendisi hariç)
    const existing = ranges.find((r) => r.name === trimmedName && r.id !== selectedId)
    if (existing) {
      setError(`Aralık adı '${trimmedName}' zaten kullanılıyor`)
      return
    }

    setLoading(true)
    setError("")
    setWarning(null)
    
    const requestData = {
      name: trimmedName,
      description: description.trim() || null,
      status,
      sizes: selectedSizes,
    }
    
    try {
      const response = await fetch(`/api/ranges/${selectedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData),
      })

      const data = await response.json()

      if (response.ok) {
        if (data.warning) {
          // Birebir aynı dağılım uyarısı
          setWarning({
            message: data.message,
            existingRangeName: data.existingRangeName,
          })
          setPendingData(requestData)
          setLoading(false)
        } else {
          alert("Aralık başarıyla güncellendi!")
          fetchRanges()
          setSelectedId("")
          setName("")
          setDescription("")
          setStatus("Aktif")
          setSelectedSizes([])
        }
      } else {
        setError(data.error || "Aralık güncellenirken bir hata oluştu")
        setLoading(false)
      }
    } catch (error) {
      setError("Aralık kaydedilirken bir hata oluştu")
      setLoading(false)
    }
  }

  const handleConfirmSave = async () => {
    if (!selectedId || !pendingData) return

    setLoading(true)
    setError("")
    setWarning(null)

    try {
      const response = await fetch(`/api/ranges/${selectedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...pendingData,
          force: true,
        }),
      })

      if (response.ok) {
        alert("Aralık başarıyla güncellendi!")
        fetchRanges()
        setSelectedId("")
        setName("")
        setDescription("")
        setStatus("Aktif")
        setSelectedSizes([])
      } else {
        const data = await response.json()
        setError(data.error || "Aralık güncellenirken bir hata oluştu")
        setLoading(false)
      }
    } catch (error) {
      setError("Aralık kaydedilirken bir hata oluştu")
      setLoading(false)
    }
  }

  const handleCancelWarning = () => {
    setWarning(null)
    setPendingData(null)
  }

  const handleDelete = async () => {
    if (!selectedId) return

    if (!confirm("Bu aralığı silmek istediğinizden emin misiniz? Ürün-aralık dağılımında kullanılıyorsa, dağılımdaki bilgiler değişmeyecektir.")) {
      return
    }

    setDeleting(true)
    try {
      const response = await fetch(`/api/ranges/${selectedId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        alert("Aralık başarıyla silindi!")
        setSelectedId("")
        setName("")
        setDescription("")
        setStatus("Aktif")
        setSelectedSizes([])
        fetchRanges()
      } else {
        const data = await response.json()
        alert(data.error || "Aralık silinirken bir hata oluştu")
      }
    } catch (error) {
      alert("Aralık silinirken bir hata oluştu")
    } finally {
      setDeleting(false)
    }
  }

  const handleCancel = () => {
    setSelectedId("")
    setName("")
    setDescription("")
    setStatus("Aktif")
    setSelectedSizes([])
    setError("")
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Aralık Düzenleme</h1>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Aralık Düzenle</CardTitle>
              <CardDescription>
                Mevcut aralıklar üzerinde düzenleme işlemleri yapılır.
              </CardDescription>
            </div>
            {selectedId && (
              <div className="flex gap-2">
                <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50">
                  <Upload className="w-4 h-4" />
                  Dosya Seç
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={handleDownloadTemplate}
                  className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 underline"
                >
                  <Download className="w-4 h-4" />
                  Şablon İndir
                </button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">
              Aralık Kodu <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 border rounded-md"
            >
              <option value="">Aralık Seçin</option>
              {ranges.map((range) => (
                <option key={range.id} value={range.id}>
                  {range.name}
                </option>
              ))}
            </select>
          </div>

          {selectedId && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Aralık Kodu <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Maksimum 20 karakter"
                    maxLength={20}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Statü <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md"
                    required
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Pasif">Pasif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Aralık Açıklaması
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Maksimum 100 karakter (opsiyonel)"
                  maxLength={100}
                  rows={2}
                  className="w-full px-3 py-2 border rounded-md text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Beden <span className="text-red-500">*</span>
                </label>
                <p className="text-xs text-gray-500 italic mb-2">
                  *EU karşılığı bulunmayan bedenler listelenmemektedir.
                </p>
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="w-full px-3 py-2 border rounded-md bg-white text-left flex items-center justify-between hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <span className="text-gray-500">
                      {selectedSizes.length > 0
                        ? `${selectedSizes.length} beden seçildi`
                        : "Beden seçin"}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        isDropdownOpen ? "transform rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                      {availableSizes.map((size) => (
                        <label
                          key={size}
                          className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSizes.includes(size)}
                            onChange={() => handleSizeSelection(size)}
                            className="w-4 h-4 mr-2"
                          />
                          <span className="text-sm">{size}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {/* Seçilen Bedenler (Tag/Chip) */}
                {selectedSizes.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedSizes.map((size) => (
                      <div
                        key={size}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-800 rounded-md text-sm"
                      >
                        <span>{size}</span>
                        <button
                          type="button"
                          onClick={() => removeSize(size)}
                          className="ml-1 hover:text-blue-600 focus:outline-none"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                  {error}
                </div>
              )}

              {warning && (
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-md">
                  <p className="text-yellow-800 text-sm mb-3">{warning.message}</p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={handleConfirmSave}
                      disabled={loading}
                      className="bg-yellow-600 hover:bg-yellow-700"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {loading ? "Kaydediliyor..." : "Evet, Kaydet"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCancelWarning}
                      disabled={loading}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Hayır, İptal
                    </Button>
                  </div>
                </div>
              )}

              {!warning && (
                <div className="flex gap-3">
                  <Button onClick={handleSave} disabled={loading}>
                    <Save className="w-4 h-4 mr-2" />
                    {loading ? "Kaydediliyor..." : "Kaydet"}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    {deleting ? "Siliniyor..." : "Sil"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleCancel}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Vazgeç
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
