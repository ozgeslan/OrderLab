"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Save, X, ChevronDown } from "lucide-react"
import { useRouter } from "next/navigation"

export default function RangeEntryPage() {
  const router = useRouter()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [status, setStatus] = useState("Aktif")
  const [selectedSizes, setSelectedSizes] = useState<string[]>([])
  const [availableSizes, setAvailableSizes] = useState<string[]>([])
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [warning, setWarning] = useState<{ message: string; existingRangeName: string; update?: boolean } | null>(null)
  const [pendingData, setPendingData] = useState<any>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Sistemde tanımlı bedenleri yükle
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

  // Kod, açıklama veya statü değiştiğinde uyarıları temizle
  useEffect(() => {
    setError("")
    setWarning(null)
    setPendingData(null)
  }, [name, description, status])

  const handleSubmit = async (e: React.FormEvent, force: boolean = false) => {
    e.preventDefault()
    setError("")
    setWarning(null)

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

    const validSizes = selectedSizes.filter((size) => size && size.trim())
    if (validSizes.length === 0) {
      setError("En az bir beden seçilmelidir")
      return
    }

    // Aynı beden kontrolü
    const uniqueSizes = [...new Set(validSizes)]
    if (uniqueSizes.length !== validSizes.length) {
      setError("Aynı beden birden fazla seçilemez")
      return
    }

    setLoading(true)
    setError("")
    setWarning(null)
    
    const requestData = {
      name: trimmedName,
      description: description.trim() || null,
      status,
      sizes: uniqueSizes,
      force,
    }
    
    try {
      const response = await fetch("/api/ranges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestData),
      })

      const data = await response.json()

      if (response.ok) {
        if (data.warning) {
          // Birebir aynı dağılım veya aynı isim uyarısı
          setWarning({
            message: data.message,
            existingRangeName: data.existingRangeName,
            update: data.update,
          })
          setPendingData(requestData)
          setLoading(false)
        } else {
          alert("Aralık başarıyla oluşturuldu!")
          router.push("/admin/ranges/list")
        }
      } else {
        setError(data.error || "Aralık oluşturulurken bir hata oluştu")
        setLoading(false)
      }
    } catch (error) {
      setError("Aralık kaydedilirken bir hata oluştu")
      setLoading(false)
    }
  }

  const handleConfirmSave = async () => {
    if (!pendingData) return

    setLoading(true)
    setError("")
    setWarning(null)

    try {
      const response = await fetch("/api/ranges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...pendingData,
          force: true,
        }),
      })

      if (response.ok) {
        alert("Aralık başarıyla oluşturuldu!")
        router.push("/admin/ranges/list")
      } else {
        const data = await response.json()
        setError(data.error || "Aralık oluşturulurken bir hata oluştu")
        setLoading(false)
      }
    } catch (error) {
      setError("Aralık kaydedilirken bir hata oluştu")
      setLoading(false)
    }
  }

  const handleConfirmUpdate = async () => {
    if (!pendingData) return
    
    setLoading(true)
    setError("")
    setWarning(null)
    
    try {
      // Mevcut aralığı bul
      const existingResponse = await fetch("/api/ranges")
      const existingRanges = await existingResponse.json()
      const existing = existingRanges.find((r: any) => r.name === pendingData.name)
      
      if (existing) {
        const updateResponse = await fetch(`/api/ranges/${existing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: pendingData.name,
            description: pendingData.description,
            status: pendingData.status,
            sizes: pendingData.sizes,
            force: true,
          }),
        })
        
        if (updateResponse.ok) {
          alert("Aralık başarıyla güncellendi!")
          router.push("/admin/ranges/list")
        } else {
          const data = await updateResponse.json()
          setError(data.error || "Güncelleme sırasında bir hata oluştu")
          setLoading(false)
        }
      } else {
        setError("Aralık bulunamadı")
        setLoading(false)
      }
    } catch (error) {
      setError("Güncelleme sırasında bir hata oluştu")
      setLoading(false)
    }
  }

  const handleCancelWarning = () => {
    setWarning(null)
    setPendingData(null)
  }


  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Aralık Girişi</h1>

      <Card>
        <CardHeader>
          <CardTitle>Yeni Aralık Tanımlama</CardTitle>
          <CardDescription>
            Yeni aralık kodu girilir ve aralık tanımlama işlemi yapılır.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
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
                  {warning.update ? (
                    <Button
                      type="button"
                      onClick={handleConfirmUpdate}
                      disabled={loading}
                      className="bg-yellow-600 hover:bg-yellow-700"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {loading ? "Güncelleniyor..." : "Evet, Güncelle"}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={handleConfirmSave}
                      disabled={loading}
                      className="bg-yellow-600 hover:bg-yellow-700"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {loading ? "Kaydediliyor..." : "Evet, Kaydet"}
                    </Button>
                  )}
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
                <Button type="submit" disabled={loading}>
                  <Save className="w-4 h-4 mr-2" />
                  {loading ? "Kaydediliyor..." : "Kaydet"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/admin/ranges/list")}
                >
                  <X className="w-4 h-4 mr-2" />
                  Vazgeç
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
