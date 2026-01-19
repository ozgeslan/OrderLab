"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Save, X, Plus, Trash2, AlertTriangle } from "lucide-react"
import { useRouter } from "next/navigation"

interface AssortmentItem {
  id?: string
  sizeUS: string
  quantity: number
}

interface Assortment {
  id: string
  code: string
  status: string
  items: AssortmentItem[]
}

export default function AssortmentEditPage() {
  const router = useRouter()
  const [assortments, setAssortments] = useState<Assortment[]>([])
  const [selectedId, setSelectedId] = useState("")
  const [status, setStatus] = useState("Aktif")
  const [items, setItems] = useState<AssortmentItem[]>([])
  const [availableSizes, setAvailableSizes] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    fetchAssortments()
    fetch("/api/sizes")
      .then((res) => res.json())
      .then((data) => setAvailableSizes(data))
      .catch(() => setAvailableSizes(["XS", "S", "M", "L", "XL", "XXL"]))
  }, [])

  useEffect(() => {
    if (selectedId) {
      const selected = assortments.find((a) => a.id === selectedId)
      if (selected) {
        setStatus(selected.status)
        setItems(selected.items.map((item) => ({ ...item })))
      }
    }
  }, [selectedId, assortments])

  const fetchAssortments = async () => {
    try {
      const response = await fetch("/api/assortments")
      if (response.ok) {
        const data = await response.json()
        setAssortments(data)
      }
    } catch (error) {
      console.error("Asorti listesi yüklenirken hata:", error)
    }
  }

  const addItem = () => {
    setItems([...items, { sizeUS: "", quantity: 0 }])
    if (error) setError("")
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
    if (error) setError("")
  }

  const updateItem = (index: number, field: keyof AssortmentItem, value: string | number) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }
    setItems(newItems)
    if (error) setError("")
  }

  const handleSave = async () => {
    if (!selectedId) {
      alert("Lütfen bir asorti seçin")
      return
    }

    const validItems = items.filter((item) => item.sizeUS && item.quantity > 0)
    if (validItems.length === 0) {
      alert("En az bir beden ve miktar tanımlanmalıdır")
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/assortments/${selectedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          items: validItems,
        }),
      })

      if (response.ok) {
        alert("Asorti başarıyla güncellendi!")
        fetchAssortments()
      } else {
        const data = await response.json()
        alert(data.message || "Asorti güncellenirken bir hata oluştu")
      }
    } catch (error) {
      alert("Asorti güncellenirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedId) return

    if (!confirm("Bu asortiyi silmek istediğinizden emin misiniz? Siparişlerde kullanılıyorsa, siparişteki miktar değişmeyecektir.")) {
      return
    }

    setDeleting(true)
    try {
      const response = await fetch(`/api/assortments/${selectedId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        alert("Asorti başarıyla silindi!")
        setSelectedId("")
        setItems([])
        fetchAssortments()
      } else {
        const data = await response.json()
        alert(data.message || "Asorti silinirken bir hata oluştu")
      }
    } catch (error) {
      alert("Asorti silinirken bir hata oluştu")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Asorti Düzenleme</h1>

      <Card>
        <CardHeader>
          <CardTitle>Asorti Düzenle</CardTitle>
          <CardDescription>
            Mevcut asortiler üzerinde düzenleme işlemleri yapılır.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">
              Asorti Kodu <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 border rounded-md"
            >
              <option value="">Asorti Seçin</option>
              {assortments.map((assortment) => (
                <option key={assortment.id} value={assortment.id}>
                  {assortment.code}
                </option>
              ))}
            </select>
          </div>

          {selectedId && (
            <>
              <div>
                <label className="block text-sm font-medium mb-2">
                  Statü <span className="text-red-500">*</span>
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pasif">Pasif</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-medium">
                    Beden ve Miktar Dağılımı <span className="text-red-500">*</span>
                  </label>
                  <Button type="button" variant="outline" size="sm" onClick={addItem}>
                    <Plus className="w-4 h-4 mr-2" />
                    Beden Ekle
                  </Button>
                </div>
                <p className="text-xs text-gray-500 italic mb-4">
                  *EU karşılığı bulunmayan bedenler listelenmemektedir.
                </p>

                <div className="space-y-3">
                  {items.map((item, index) => (
                    <div key={index} className="flex gap-3 items-center">
                      <select
                        value={item.sizeUS}
                        onChange={(e) => updateItem(index, "sizeUS", e.target.value)}
                        className="flex-1 px-3 py-2 border rounded-md"
                      >
                        <option value="">Beden Seçin</option>
                        {availableSizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                      <Input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, "quantity", parseInt(e.target.value) || 0)}
                        placeholder="Miktar"
                        min="1"
                        className="w-32"
                      />
                      {items.length > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => removeItem(index)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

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
                  onClick={() => {
                    setSelectedId("")
                    setItems([])
                  }}
                >
                  <X className="w-4 h-4 mr-2" />
                  Vazgeç
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
