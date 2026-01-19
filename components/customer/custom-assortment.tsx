"use client"

import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { useSession } from "next-auth/react"

interface RangeItem {
  sizeUS: string
}

interface CustomAssortmentProps {
  productGroup?: string
  gender?: string
  productRangeId?: string
  onItemsChange?: (items: { sizeUS: string; quantity: number }[]) => void
  onTemplateChange?: (saveAsTemplate: boolean, templateName?: string) => void
  onClose?: () => void
  initialItems?: { sizeUS: string; quantity: number }[]
}

export default function CustomAssortment({
  productGroup,
  gender,
  productRangeId,
  onItemsChange,
  onTemplateChange,
  onClose,
  initialItems,
}: CustomAssortmentProps) {
  const [rangeItems, setRangeItems] = useState<RangeItem[]>([])
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  const [templateName, setTemplateName] = useState("")
  const [loading, setLoading] = useState(false)
  const { data: session } = useSession()

  useEffect(() => {
    if (productRangeId) {
      loadRange()
    }
  }, [productRangeId])

  // initialItems değiştiğinde quantities'i güncelle
  useEffect(() => {
    if (initialItems && initialItems.length > 0 && rangeItems.length > 0) {
      const newQuantities: Record<string, number> = {}
      // Önce tüm bedenleri 0 ile başlat
      rangeItems.forEach(item => {
        newQuantities[item.sizeUS] = 0
      })
      // Sonra initialItems'dan miktarları ata
      initialItems.forEach(item => {
        if (newQuantities.hasOwnProperty(item.sizeUS)) {
          newQuantities[item.sizeUS] = item.quantity
        }
      })
      setQuantities(newQuantities)
    }
  }, [initialItems, rangeItems])

  const loadRange = async () => {
    if (!productRangeId) return

    setLoading(true)
    try {
      // ProductRange'dan range bilgisini al
      const response = await fetch(`/api/product-ranges/${productRangeId}`)
      if (response.ok) {
        const productRange = await response.json()
        if (productRange.range?.items) {
          setRangeItems(productRange.range.items)
          // Başlangıç miktarlarını 0 yap
          const initialQuantities: Record<string, number> = {}
          productRange.range.items.forEach((item: RangeItem) => {
            initialQuantities[item.sizeUS] = 0
          })
          setQuantities(initialQuantities)
        }
      }
    } catch (error) {
      console.error("Aralık yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleQuantityChange = (sizeUS: string, value: string) => {
    const numValue = parseInt(value) || 0
    const newQuantities = {
      ...quantities,
      [sizeUS]: numValue,
    }
    setQuantities(newQuantities)
    
    // Parent component'e bildir
    if (onItemsChange) {
      const items = Object.entries(newQuantities)
        .filter(([_, qty]) => qty > 0)
        .map(([sizeUS, quantity]) => ({
          sizeUS,
          quantity,
        }))
      onItemsChange(items)
    }
  }

  const getTotalQuantity = () => {
    return Object.values(quantities).reduce((sum, qty) => sum + qty, 0)
  }

  const getMinimumQuantity = () => {
    if (productGroup === "Ayakkabı") return 12
    if (productGroup === "Tekstil") return 6
    if (productGroup === "Acc&Eqp") return 5
    return 0
  }

  const isValid = () => {
    const total = getTotalQuantity()
    const minimum = getMinimumQuantity()
    return total >= minimum
  }

  // customItems hesapla (buton disabled kontrolü için)
  const currentCustomItems = Object.entries(quantities)
    .filter(([_, qty]) => qty > 0)
    .map(([sizeUS, quantity]) => ({
      sizeUS,
      quantity,
    }))

  // Checkbox değiştiğinde parent component'e bildir
  const handleTemplateCheckboxChange = (checked: boolean) => {
    setSaveAsTemplate(checked)
    if (onTemplateChange) {
      onTemplateChange(checked, checked ? templateName : undefined)
    }
  }

  // Template name değiştiğinde parent component'e bildir
  const handleTemplateNameChange = (name: string) => {
    setTemplateName(name)
    if (onTemplateChange && saveAsTemplate) {
      onTemplateChange(true, name)
    }
  }

  if (loading) {
    return <div className="p-4">Yükleniyor...</div>
  }

  if (rangeItems.length === 0) {
    return <div className="p-4 text-gray-500">Bu ürün için aralık tanımlanmamış</div>
  }

  return (
    <div className="space-y-4">
      <div className="border rounded-lg overflow-hidden bg-white">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Beden (US)</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Miktar</th>
            </tr>
          </thead>
          <tbody>
            {rangeItems.map((item) => (
              <tr key={item.sizeUS} className="border-t hover:bg-gray-50">
                <td className="px-4 py-3 text-sm">{item.sizeUS}</td>
                <td className="px-4 py-3">
                  <Input
                    type="number"
                    min="0"
                    value={quantities[item.sizeUS] || 0}
                    onChange={(e) => handleQuantityChange(item.sizeUS, e.target.value)}
                    className="w-28 h-9"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between bg-gray-50 p-3 rounded-md">
        <div>
          <span className="text-sm text-gray-700">Toplam: </span>
          <span className={`font-semibold text-lg ${isValid() ? "text-green-600" : "text-red-600"}`}>
            {getTotalQuantity()}
          </span>
          <span className="text-sm text-gray-600 ml-2">
            (Minimum: {getMinimumQuantity()})
          </span>
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <label className="flex items-start gap-3 cursor-pointer p-3 border rounded-md hover:bg-gray-50">
          <input
            type="checkbox"
            checked={saveAsTemplate}
            onChange={(e) => handleTemplateCheckboxChange(e.target.checked)}
            className="w-4 h-4 mt-0.5"
          />
          <span className="text-sm text-gray-700">
            Eşleşen bedenler için tüm ürünlerde bu asorti seçilebilir
          </span>
        </label>

        {saveAsTemplate && (
          <div className="space-y-2">
            <Label htmlFor="templateName" className="text-sm font-medium text-gray-700">
              Asortiye vermek istediğiniz adı giriniz.
            </Label>
            <Input
              id="templateName"
              value={templateName}
              onChange={(e) => handleTemplateNameChange(e.target.value)}
              placeholder="Asorti Adı"
              className="h-10"
            />
          </div>
        )}
      </div>

      {/* Butonlar */}
      {onClose && (
        <div className="flex gap-3 justify-end pt-4 border-t">
          <Button variant="outline" onClick={onClose} className="px-6">
            Vazgeç
          </Button>
          <Button
            onClick={() => {
              if (isValid() && currentCustomItems.length > 0) {
                onClose()
              } else if (!isValid()) {
                alert(`Minimum toplam adet: ${getMinimumQuantity()}`)
              } else {
                alert("En az bir beden için miktar giriniz")
              }
            }}
            disabled={!isValid() || currentCustomItems.length === 0}
            className="px-6"
          >
            Kaydet
          </Button>
        </div>
      )}
    </div>
  )
}
