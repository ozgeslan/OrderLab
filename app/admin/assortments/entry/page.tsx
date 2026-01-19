"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Save, X, Plus, Trash2, ChevronDown } from "lucide-react"
import { useRouter } from "next/navigation"

interface AssortmentItem {
  sizeUS: string
  quantity: number
}

export default function AssortmentEntryPage() {
  const router = useRouter()
  const [code, setCode] = useState("")
  const [status, setStatus] = useState("Aktif")
  const [items, setItems] = useState<AssortmentItem[]>([])
  const [availableSizes, setAvailableSizes] = useState<string[]>([])
  const [selectedSizes, setSelectedSizes] = useState<string[]>([])
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [warning, setWarning] = useState<{ message: string; existingCode: string; update?: boolean } | null>(null)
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

  // Seçilen bedenler değiştiğinde items'ı güncelle ve uyarıları temizle
  useEffect(() => {
    setItems((prevItems) => {
      const newItems: AssortmentItem[] = selectedSizes.map((size) => {
        const existingItem = prevItems.find((item) => item.sizeUS === size)
        return existingItem || { sizeUS: size, quantity: 0 }
      })
      return newItems
    })
    setError("")
    setWarning(null)
    setPendingData(null)
  }, [selectedSizes])

  // Kod veya statü değiştiğinde uyarıları temizle
  useEffect(() => {
    setError("")
    setWarning(null)
    setPendingData(null)
  }, [code, status])

  const handleSizeSelection = (size: string) => {
    if (selectedSizes.includes(size)) {
      setSelectedSizes(selectedSizes.filter((s) => s !== size))
      setItems(items.filter((item) => item.sizeUS !== size))
    } else {
      setSelectedSizes([...selectedSizes, size])
    }
  }

  const removeSize = (size: string) => {
    setSelectedSizes(selectedSizes.filter((s) => s !== size))
    setItems(items.filter((item) => item.sizeUS !== size))
  }

  const updateItem = (index: number, field: keyof AssortmentItem, value: string | number) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }
    setItems(newItems)
    setError("")
    setWarning(null)
    setPendingData(null)
  }

  // Toplam miktarı hesapla
  const totalQuantity = items.reduce((sum, item) => sum + (item.quantity || 0), 0)

  const handleSubmit = async (e: React.FormEvent, force: boolean = false) => {
    e.preventDefault()
    setError("")
    setWarning(null)

    // Validasyonlar
    if (!code.trim()) {
      setError("Asorti kodu zorunludur")
      return
    }

    if (code.trim().length > 20) {
      setError("Asorti kodu en fazla 20 karakter olabilir")
      return
    }

    const validItems = items.filter((item) => item.sizeUS && item.quantity > 0)
    if (validItems.length === 0) {
      setError("En az bir beden ve miktar tanımlanmalıdır")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/assortments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          status,
          items: validItems,
          force,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.warning) {
          setWarning({ 
            message: data.message, 
            existingCode: data.existingCode,
            update: data.update 
          })
          setPendingData({ code: code.trim(), status, items: validItems, force: true })
        } else {
          alert("Başarıyla Kaydedildi")
          router.push("/admin/assortments/list")
        }
      } else {
        const data = await response.json()
        setError(data.error || "Asorti kaydedilirken bir hata oluştu")
      }
    } catch (error) {
      setError("Asorti kaydedilirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmUpdate = async () => {
    if (!pendingData) return
    
    setLoading(true)
    try {
      // Mevcut asortiyi bul
      const existingResponse = await fetch("/api/assortments")
      const existingAssortments = await existingResponse.json()
      const existing = existingAssortments.find((a: any) => a.code === pendingData.code)
      
      if (existing) {
        const updateResponse = await fetch(`/api/assortments/${existing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: pendingData.status,
            items: pendingData.items,
          }),
        })
        
        if (updateResponse.ok) {
          alert("Asorti başarıyla güncellendi!")
          router.push("/admin/assortments/list")
        } else {
          const data = await updateResponse.json()
          setError(data.error || "Güncelleme sırasında bir hata oluştu")
        }
      } else {
        setError("Asorti bulunamadı")
      }
    } catch (error) {
      setError("Güncelleme sırasında bir hata oluştu")
    } finally {
      setLoading(false)
      setWarning(null)
      setPendingData(null)
    }
  }

  const handleCancelWarning = () => {
    setWarning(null)
    setPendingData(null)
    setLoading(false)
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Asorti Girişi</h1>

      <Card>
        <CardHeader>
          <CardTitle>Yeni Asorti Tanımlama</CardTitle>
          <CardDescription>
            Yeni asorti kodu girilir ve asorti tanımlama işlemi yapılır.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Asorti Kodu <span className="text-red-500">*</span>
                </label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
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
              <div className="flex justify-between items-center mb-4">
                <label className="block text-sm font-medium">
                  Beden ve Miktar Dağılımı <span className="text-red-500">*</span>
                </label>
                {totalQuantity > 0 && (
                  <div className="text-sm font-semibold text-blue-600">
                    Toplam Miktar: {totalQuantity}
                  </div>
                )}
              </div>

              {/* Beden Dropdown */}
              <div className="mb-4">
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

              {/* Seçilen Bedenler için Miktar Girişi */}
              {items.length > 0 && (
                <div className="space-y-3">
                  <label className="block text-sm font-medium mb-2">
                    Miktar Girişi
                  </label>
                  {items.map((item, index) => (
                    <div key={item.sizeUS} className="flex gap-3 items-center">
                      <div className="w-24 px-3 py-2 border rounded-md bg-gray-100 text-sm font-medium">
                        {item.sizeUS}
                      </div>
                      <Input
                        type="number"
                        value={item.quantity || ""}
                        onChange={(e) => updateItem(index, "quantity", parseInt(e.target.value) || 0)}
                        placeholder="Miktar"
                        min="1"
                        className="flex-1"
                        required
                      />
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
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md text-yellow-700 text-sm">
                <p className="mb-2">{warning.message}</p>
                {warning.update ? (
                  <div className="flex gap-2">
                    <Button onClick={handleConfirmUpdate} disabled={loading}>
                      Evet, Güncelle
                    </Button>
                    <Button variant="outline" onClick={handleCancelWarning} disabled={loading}>
                      Hayır, İptal
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button onClick={() => handleSubmit(new Event("submit") as unknown as React.FormEvent, true)} disabled={loading}>
                      Evet, Kaydet
                    </Button>
                    <Button variant="outline" onClick={handleCancelWarning} disabled={loading}>
                      Hayır, İptal
                    </Button>
                  </div>
                )}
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
                  onClick={() => router.push("/admin/assortments/list")}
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
