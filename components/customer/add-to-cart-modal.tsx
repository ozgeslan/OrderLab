"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { useSession } from "next-auth/react"
import CustomAssortment from "./custom-assortment"

interface Product {
  id: string
  code: string
  name: string
  productGroup?: string
  gender?: string
  recommendedAssortment?: string
}

interface Assortment {
  id: string
  code: string
  items: { sizeUS: string; quantity: number }[]
}

interface Customer {
  id: string
  mainCustomerCode: string
  mainCustomerName: string
  locationCode?: string
  locationName?: string
}

interface AddToCartModalProps {
  product: Product
  open: boolean
  onClose: () => void
  onCartUpdate?: () => void
}

export default function AddToCartModal({ product, open, onClose, onCartUpdate }: AddToCartModalProps) {
  const { data: session } = useSession()
  const [selectedAssortmentType, setSelectedAssortmentType] = useState<"recommended" | "custom" | "saved" | null>(null)
  const [selectedAssortment, setSelectedAssortment] = useState<string>("")
  const [assortmentMultiplier, setAssortmentMultiplier] = useState<string>("1")
  const [selectedLocation, setSelectedLocation] = useState<string>("")
  const [recommendedAssortments, setRecommendedAssortments] = useState<Assortment[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [productRangeId, setProductRangeId] = useState<string>("")
  const [productRangeItems, setProductRangeItems] = useState<string[]>([]) // Range'deki bedenler
  const [loading, setLoading] = useState(false)
  const [customItems, setCustomItems] = useState<{ sizeUS: string; quantity: number }[]>([])
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  const [templateName, setTemplateName] = useState("")
  const [userAssortments, setUserAssortments] = useState<any[]>([])
  const [selectedUserAssortment, setSelectedUserAssortment] = useState<string>("")
  const [minAssortmentQuantity, setMinAssortmentQuantity] = useState<number>(0)

  useEffect(() => {
    if (open) {
      loadData()
      // Default olarak "Önerilen Asorti" seç
      setSelectedAssortmentType("recommended")
    } else {
      resetState()
    }
  }, [open, product])

  useEffect(() => {
    if (!open) return

    if (selectedAssortmentType === "recommended") {
      if (recommendedAssortments.length === 1 && !selectedAssortment) {
        setSelectedAssortment(recommendedAssortments[0].id)
      }
    }
  }, [open, selectedAssortmentType, productRangeId, recommendedAssortments.length, selectedAssortment])

  const resetState = () => {
    setSelectedAssortmentType(null)
    setSelectedAssortment("")
    setAssortmentMultiplier("1")
    setSelectedLocation("")
    setCustomItems([])
    setSaveAsTemplate(false)
    setTemplateName("")
    setSelectedUserAssortment("")
  }

  const loadData = async () => {
    setLoading(true)
    try {
      // Önerilen asortiyi yükle
      if (product.recommendedAssortment) {
        const assortmentResponse = await fetch(`/api/assortments?status=Aktif`)
        if (assortmentResponse.ok) {
          const assortments = await assortmentResponse.json()
          const recommended = assortments.find(
            (a: Assortment) => a.code.trim().toLowerCase() === product.recommendedAssortment?.trim().toLowerCase()
          )
          if (recommended) {
            setRecommendedAssortments([recommended])
            // Minimum asorti miktarını hesapla
            const minQty = recommended.items.reduce((sum: number, item: any) => sum + item.quantity, 0)
            setMinAssortmentQuantity(minQty)
          } else {
            // Asorti bulunamadı, "Kendin Yarat" seçeneğini göster
            setSelectedAssortmentType("custom")
          }
        } else {
          // API hatası, "Kendin Yarat" seçeneğini göster
          setSelectedAssortmentType("custom")
        }
      } else {
        // recommendedAssortment yok, "Kendin Yarat" seçeneğini göster
        setSelectedAssortmentType("custom")
      }

      // Carileri yükle (ürün segment'lerine göre filtrelenmiş)
      const customersResponse = await fetch(`/api/customer/customers?productId=${product.id}`)
      if (customersResponse.ok) {
        const data = await customersResponse.json()
        setCustomers(data)
      }

      // Kullanıcı asortilerini yükle
      const userAssortmentsResponse = await fetch("/api/customer/assortments")
      if (userAssortmentsResponse.ok) {
        const data = await userAssortmentsResponse.json()
        setUserAssortments(data)
      }

      // Ürün aralığını yükle
      if (session?.seasonId) {
        const productRangeResponse = await fetch(
          `/api/product-ranges?seasonId=${session.seasonId}&productId=${product.id}`
        )
        
        if (productRangeResponse.ok) {
          const productRanges = await productRangeResponse.json()
          
          if (productRanges.error) {
            setProductRangeId("")
            setProductRangeItems([])
          } else if (Array.isArray(productRanges) && productRanges.length > 0) {
            setProductRangeId(productRanges[0].id)
            // Range items'ı yükle
            const rangeDetailResponse = await fetch(`/api/product-ranges/${productRanges[0].id}`)
            if (rangeDetailResponse.ok) {
              const rangeDetail = await rangeDetailResponse.json()
              if (rangeDetail.range?.items) {
                setProductRangeItems(rangeDetail.range.items.map((item: any) => item.sizeUS))
              }
            }
          } else {
            setProductRangeId("")
            setProductRangeItems([])
          }
        } else {
          setProductRangeId("")
          setProductRangeItems([])
        }
      } else {
        setProductRangeId("")
        setProductRangeItems([])
      }
    } catch (error) {
      console.error("Veri yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const calculatedQuantity = selectedAssortment && assortmentMultiplier
    ? (() => {
        const assortment = recommendedAssortments.find((a) => a.id === selectedAssortment)
        if (assortment) {
          const multiplier = parseInt(assortmentMultiplier) || 1
          return assortment.items.reduce(
            (sum, item) => sum + item.quantity * multiplier,
            0
          )
        }
        return 0
      })()
    : null

  const handleSave = async () => {
    // Kendin Yarat için validasyon - minimum asorti miktarı kontrolü
    if (selectedAssortmentType === "custom" && customItems.length > 0) {
      const totalQuantity = customItems.reduce((sum, item) => sum + item.quantity, 0)
      
      if (minAssortmentQuantity > 0 && totalQuantity < minAssortmentQuantity) {
        alert(`Toplam miktar (${totalQuantity}) minimum asorti miktarından (${minAssortmentQuantity}) az`)
        return
      }
    }

    // Kayıtlı asorti için de minimum kontrolü
    if (selectedAssortmentType === "saved" && customItems.length > 0) {
      const totalQuantity = customItems.reduce((sum, item) => sum + item.quantity, 0)
      
      if (minAssortmentQuantity > 0 && totalQuantity < minAssortmentQuantity) {
        alert(`Toplam miktar (${totalQuantity}) minimum asorti miktarından (${minAssortmentQuantity}) az`)
        return
      }
    }

    let finalAssortmentId: string | null = null
    let finalUserAssortmentId: string | null = null
    let finalQuantity: number | undefined = undefined

    // Asorti seçimi
    if (selectedAssortmentType === "recommended" && selectedAssortment) {
      finalAssortmentId = selectedAssortment
      if (assortmentMultiplier && calculatedQuantity) {
        finalQuantity = calculatedQuantity
      }
    } else if (selectedAssortmentType === "saved" && selectedUserAssortment) {
      // Kayıtlı kullanıcı asortisi
      finalUserAssortmentId = selectedUserAssortment
      finalQuantity = customItems.reduce((sum, item) => sum + item.quantity, 0)
    } else if (selectedAssortmentType === "custom" && customItems.length > 0) {
      // Kendin Yarat asortisi
      if (saveAsTemplate && templateName) {
        try {
          const templateResponse = await fetch("/api/customer/assortments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: templateName,
              productGroup: product.productGroup,
              gender: product.gender,
              items: customItems,
            }),
          })
          if (templateResponse.ok) {
            const template = await templateResponse.json()
            finalUserAssortmentId = template.id
          }
        } catch (error) {
          console.error("Template kaydetme hatası:", error)
        }
      }
      finalQuantity = customItems.reduce((sum, item) => sum + item.quantity, 0)
    }

    // Sepete ekle
    try {
      const response = await fetch("/api/customer/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          assortmentId: finalAssortmentId,
          userAssortmentId: finalUserAssortmentId,
          locationId: selectedLocation || null,
          quantity: finalQuantity || 1,
          addedBy: "user",
        }),
      })

      if (response.ok) {
        if (onCartUpdate) {
          onCartUpdate()
        }
        window.dispatchEvent(new CustomEvent("cartUpdated"))
        onClose()
      } else {
        const error = await response.json()
        alert(error.error || "Sepete ekleme hatası")
      }
    } catch (error) {
      console.error("Sepete ekleme hatası:", error)
      alert("Sepete ekleme sırasında bir hata oluştu")
    }
  }

  const handleAssortmentTypeChange = (value: string) => {
    if (value === "") {
      setSelectedAssortmentType(null)
      setSelectedAssortment("")
      setSelectedUserAssortment("")
      setCustomItems([])
    } else if (value === "custom") {
      setSelectedAssortmentType("custom")
      setSelectedUserAssortment("")
      setCustomItems([])
    } else if (value === "recommended") {
      setSelectedAssortmentType("recommended")
      setSelectedUserAssortment("")
      setCustomItems([])
      if (recommendedAssortments.length === 1) {
        setSelectedAssortment(recommendedAssortments[0].id)
      } else {
        setSelectedAssortment("")
      }
    } else if (value.startsWith("saved_")) {
      // Kayıtlı asorti seçildi
      const assortmentId = value.replace("saved_", "")
      setSelectedAssortmentType("saved")
      setSelectedUserAssortment(assortmentId)
      setSelectedAssortment("")
      
      // Seçilen asortinin item'larını yükle
      const selected = userAssortments.find(ua => ua.id === assortmentId)
      if (selected && selected.items) {
        const items = selected.items.map((item: any) => ({
          sizeUS: item.sizeUS,
          quantity: item.quantity
        }))
        setCustomItems(items)
      }
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0">
          <div className="sticky top-0 bg-white z-10 border-b px-6 py-4">
            <DialogHeader className="pb-0">
              <DialogTitle className="text-2xl font-bold text-gray-900">
                Sepete Ekle
              </DialogTitle>
              <p className="text-sm text-gray-500 mt-1">Ürün: {product.code} - {product.name}</p>
              <button
                onClick={onClose}
                className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
                <span className="sr-only">Kapat</span>
              </button>
            </DialogHeader>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-4 text-gray-600">Yükleniyor...</p>
            </div>
          ) : (
            <div className="p-6 space-y-6">
              {/* Asorti Seçimi */}
              <div className="space-y-3">
                <Label className="text-base font-semibold text-gray-900">Asorti Seçimi</Label>
                <select
                  value={selectedAssortmentType === "saved" ? `saved_${selectedUserAssortment}` : (selectedAssortmentType || "")}
                  onChange={(e) => handleAssortmentTypeChange(e.target.value)}
                  className="h-11 w-full text-base border-2 border-gray-200 rounded-md px-3 py-2 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:outline-none"
                >
                  <option value="">Asorti tipi seçin</option>
                  <option value="recommended">Önerilen Asorti</option>
                  <option value="custom">Kendin Yarat</option>
                  {/* Kayıtlı kullanıcı asortileri */}
                  {userAssortments
                    .filter(ua => {
                      // Eğer productGroup veya gender yoksa veya boş string ise, tüm asortileri göster
                      // Eğer varsa, eşleşenleri göster (veya asortide belirtilmemişse göster)
                      const hasProductGroup = product.productGroup && product.productGroup.trim() !== ""
                      const hasGender = product.gender && product.gender.trim() !== ""
                      
                      if (!hasProductGroup && !hasGender) {
                        return true
                      }
                      
                      const productGroupMatch = !hasProductGroup || !ua.productGroup || ua.productGroup === product.productGroup
                      const genderMatch = !hasGender || !ua.gender || ua.gender === product.gender
                      return productGroupMatch && genderMatch
                    })
                    .map(ua => (
                      <option key={ua.id} value={`saved_${ua.id}`}>
                        {ua.name}
                      </option>
                    ))}
                </select>

                {/* Önerilen Asorti Detayları */}
                {selectedAssortmentType === "recommended" && (
                  <>
                    {recommendedAssortments.length > 0 ? (
                      <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200 space-y-4">
                    <div>
                      <Label className="text-sm font-medium text-gray-700">Asorti Seçin</Label>
                      <select 
                        value={selectedAssortment} 
                        onChange={(e) => setSelectedAssortment(e.target.value)}
                        className="h-10 w-full mt-2 text-sm border-2 border-gray-200 rounded-md px-3 py-2 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:outline-none"
                      >
                        <option value="">Asorti seçin</option>
                        {recommendedAssortments.map((assortment) => {
                          const totalQuantity = assortment.items.reduce(
                            (sum, item) => sum + item.quantity,
                            0
                          )
                          return (
                            <option key={assortment.id} value={assortment.id}>
                              {assortment.code} (Toplam: {totalQuantity} adet)
                            </option>
                          )
                        })}
                      </select>
                    </div>

                    {selectedAssortment && (() => {
                      const assortment = recommendedAssortments.find((a) => a.id === selectedAssortment)
                      const assortmentQuantity = assortment ? assortment.items.reduce((sum, item) => sum + item.quantity, 0) : 0
                      const multiplier = parseInt(assortmentMultiplier) || 1
                      const totalQuantity = assortmentQuantity * multiplier
                      
                      return (
                        <div className="space-y-3">
                          <div>
                            <Label className="text-sm font-medium text-gray-700">Asorti Katı</Label>
                            <Input
                              type="number"
                              min="1"
                            value={assortmentMultiplier}
                            onChange={(e) => setAssortmentMultiplier(e.target.value)}
                            className="mt-2 h-10"
                            placeholder="1"
                          />
                        </div>
                        <div className="p-3 bg-white rounded-md border border-blue-300">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-gray-700">Asorti Miktarı:</span>
                              <span className="text-sm font-semibold text-gray-900">{assortmentQuantity} adet</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-gray-700">Asorti Katı:</span>
                              <span className="text-sm font-semibold text-gray-900">{multiplier}</span>
                            </div>
                            <div className="flex items-center justify-between border-t pt-2">
                              <span className="text-sm font-medium text-gray-700">Toplam Adet:</span>
                              <span className="text-lg font-bold text-blue-600">{totalQuantity} adet</span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              Toplam Adet = Asorti Katı × Asorti Miktarı
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                    })()}
                  </div>
                    ) : (
                      <div className="mt-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                        <p className="text-sm text-yellow-800">
                          ⚠️ Bu ürün için önerilen asorti bulunmamaktadır. Lütfen "Kendin Yarat" seçeneğini kullanın.
                        </p>
                      </div>
                    )}
                  </>
                )}

                {/* Kayıtlı Asorti Seçildiğinde - Editable */}
                {selectedAssortmentType === "saved" && selectedUserAssortment && (
                  <div className="mt-4 p-4 bg-purple-50 rounded-lg border border-purple-200">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium text-gray-700">Seçilen Asorti</Label>
                        <span className="text-sm font-semibold text-purple-600">
                          {userAssortments.find(ua => ua.id === selectedUserAssortment)?.name}
                        </span>
                      </div>
                      
                      {productRangeItems.length > 0 ? (
                        <>
                          <p className="text-xs text-gray-500">
                            Ürün aralığındaki bedenler gösterilmektedir. Miktarları değiştirebilirsiniz.
                          </p>
                          <div className="border rounded-lg overflow-hidden bg-white">
                            <table className="w-full">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700">Beden (US)</th>
                                  <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700">Miktar</th>
                                </tr>
                              </thead>
                              <tbody>
                                {productRangeItems.map((sizeUS) => {
                                  const existingItem = customItems.find(item => item.sizeUS === sizeUS)
                                  const quantity = existingItem?.quantity || 0
                                  return (
                                    <tr key={sizeUS} className="border-t hover:bg-gray-50">
                                      <td className="px-4 py-2 text-sm">{sizeUS}</td>
                                      <td className="px-4 py-2">
                                        <Input
                                          type="number"
                                          min="0"
                                          value={quantity}
                                          onChange={(e) => {
                                            const newQuantity = parseInt(e.target.value) || 0
                                            setCustomItems(prev => {
                                              // Mevcut item'ları kopyala
                                              const updated = prev.filter(item => item.sizeUS !== sizeUS)
                                              if (newQuantity > 0) {
                                                updated.push({ sizeUS, quantity: newQuantity })
                                              }
                                              return updated
                                            })
                                          }}
                                          className="w-24 h-9"
                                        />
                                      </td>
                                    </tr>
                                  )
                                })}
                              </tbody>
                            </table>
                          </div>
                          <div className="p-3 bg-white rounded-md border border-purple-300">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-gray-700">Toplam:</span>
                              <span className="text-lg font-bold text-purple-600">
                                {customItems.filter(i => i.quantity > 0).length} beden, {customItems.reduce((sum, item) => sum + item.quantity, 0)} adet
                              </span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="p-3 bg-yellow-50 rounded-md border border-yellow-200">
                          <p className="text-sm text-yellow-800">
                            ⚠️ Bu ürün için beden aralığı tanımlanmamış. Asortinin tüm bedenleri gösterilemiyor.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Kendin Yarat - Inline CustomAssortment */}
                {selectedAssortmentType === "custom" && (
                  <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
                    {loading ? (
                      <div className="text-center py-4">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                        <p className="text-sm text-gray-600 mt-2">Aralık bilgisi yükleniyor...</p>
                      </div>
                    ) : productRangeId ? (
                      <>
                        <CustomAssortment
                          productGroup={product.productGroup}
                          gender={product.gender}
                          productRangeId={productRangeId}
                          onItemsChange={(items) => setCustomItems(items)}
                          onTemplateChange={(save, name) => {
                            setSaveAsTemplate(save)
                            setTemplateName(name || "")
                          }}
                        />
                        {customItems.length > 0 && (
                          <div className="mt-4 p-3 bg-white rounded-md border border-green-300">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-gray-700">Toplam:</span>
                              <span className="text-lg font-bold text-green-600">
                                {customItems.length} beden, {customItems.reduce((sum, item) => sum + item.quantity, 0)} adet
                              </span>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="p-3 bg-yellow-50 rounded-md border border-yellow-200">
                        <p className="text-sm text-yellow-800">
                          ⚠️ Bu ürün için beden aralığı (Range) tanımlanmamış. Lütfen Admin panelinden "Ürün-Aralık Dağılım" menüsünden bu ürün için aralık ataması yapın.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Lokasyon Seçimi */}
              <div className="space-y-2">
                <Label className="text-base font-semibold text-gray-900">
                  Lokasyon Seçimi
                  <span className="text-sm font-normal text-gray-500 ml-2">(Opsiyonel)</span>
                </Label>
                <select 
                  value={selectedLocation} 
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="h-11 w-full text-base border-2 border-gray-200 rounded-md px-3 py-2 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:outline-none"
                >
                  <option value="">Lokasyon seçin</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.mainCustomerName}
                      {customer.locationName && ` - ${customer.locationName}`}
                    </option>
                  ))}
                </select>
              </div>


              {/* Butonlar */}
              <div className="flex gap-3 justify-end pt-4 border-t">
                <Button 
                  variant="outline" 
                  onClick={onClose} 
                  className="px-8 h-11 text-base"
                >
                  İptal
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={
                    (selectedAssortmentType === "recommended" && !selectedAssortment) ||
                    (selectedAssortmentType === "custom" && customItems.length === 0) ||
                    (selectedAssortmentType === "saved" && !selectedUserAssortment) ||
                    (selectedAssortmentType === null)
                  }
                  className="px-8 h-11 text-base bg-blue-600 hover:bg-blue-700"
                >
                  Sepete Ekle
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
