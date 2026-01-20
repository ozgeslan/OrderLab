"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import CustomAssortment from "./custom-assortment"

interface ProductDetailData {
  product: {
    id: string
    code: string
    name: string
    brand?: string
    styleCode?: string
    colorCode?: string
    colorDescription?: string
    modelName?: string
    collectionName?: string
    productGroup?: string
    gender?: string
    division?: string
    sub1?: string
    sub2?: string
    marketingLevel?: string
    psfTry?: number
    psfCurrency?: { price: number; currency: string } | null
    waterproofing?: string
    heelHeight?: string
    carbonPlate?: string
    pronationType?: string
    cushioning?: string
    pace?: string
    distance?: string
    surface?: string
    runner?: string
    recommendedAssortment?: string
  }
  colorVariants: Array<{
    id: string
    code: string
    name: string
    colorCode?: string
    colorDescription?: string
  }>
  assortment?: {
    id: string
    code: string
    items: Array<{ sizeUS: string; quantity: number }>
  }
  productRange?: {
    id: string
    range: {
      items: Array<{ sizeUS: string }>
    }
  }
}

interface ProductDetailProps {
  productData: ProductDetailData
}

export default function ProductDetail({ productData }: ProductDetailProps) {
  const router = useRouter()
  const { data: session } = useSession()
  const { product, colorVariants, assortment, productRange } = productData

  // Görsel state'leri
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null)
  const [images, setImages] = useState<Array<{ index: number; url: string }>>([])

  // Asorti state'leri
  const [selectedAssortmentType, setSelectedAssortmentType] = useState<"recommended" | "custom" | "saved" | null>(null)
  const [selectedAssortment, setSelectedAssortment] = useState<string>("")
  const [assortmentMultiplier, setAssortmentMultiplier] = useState<string>("1")
  const [selectedLocation, setSelectedLocation] = useState<string>("")
  const [customItems, setCustomItems] = useState<{ sizeUS: string; quantity: number }[]>([])
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  const [templateName, setTemplateName] = useState("")
  const [userAssortments, setUserAssortments] = useState<any[]>([])
  const [selectedUserAssortment, setSelectedUserAssortment] = useState<string>("")
  const [productRangeItems, setProductRangeItems] = useState<string[]>([])


  // Cariler
  const [customers, setCustomers] = useState<Array<{
    id: string
    mainCustomerCode: string
    mainCustomerName: string
    locationCode?: string
    locationName?: string
  }>>([])

  // Görselleri yükle
  useEffect(() => {
    const loadImages = async () => {
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(product.code)}/images`)
        if (response.ok) {
          const data = await response.json()
          setImages(data.images || [])
          if (data.images && data.images.length > 0) {
            setSelectedImageIndex(0)
          }
        }
      } catch (error) {
        console.error("Görsel yükleme hatası:", error)
      }
    }
    loadImages()
  }, [product.code])

  // Carileri yükle (ürün segment'lerine göre filtrelenmiş)
  useEffect(() => {
    const loadCustomers = async () => {
      try {
        const response = await fetch(`/api/customer/customers?productId=${product.id}`)
        if (response.ok) {
          const data = await response.json()
          setCustomers(data)
        }
      } catch (error) {
        console.error("Cari yükleme hatası:", error)
      }
    }
    if (product.id) {
      loadCustomers()
    }
  }, [product.id])

  // Kullanıcı asortilerini yükle
  useEffect(() => {
    const loadUserAssortments = async () => {
      try {
        const response = await fetch("/api/customer/assortments")
        if (response.ok) {
          const data = await response.json()
          setUserAssortments(data)
        }
      } catch (error) {
        console.error("Kullanıcı asorti yükleme hatası:", error)
      }
    }
    loadUserAssortments()
  }, [])

  // ProductRange items yükle
  useEffect(() => {
    if (productRange?.id) {
      const loadRangeItems = async () => {
        try {
          const response = await fetch(`/api/product-ranges/${productRange.id}`)
          if (response.ok) {
            const data = await response.json()
            if (data.range?.items) {
              setProductRangeItems(data.range.items.map((item: any) => item.sizeUS))
            }
          }
        } catch (error) {
          console.error("Range items yükleme hatası:", error)
        }
      }
      loadRangeItems()
    }
  }, [productRange?.id])


  // Hesaplanan miktar (Önerilen Asorti için)
  const calculatedQuantity = selectedAssortment && assortment && assortmentMultiplier
    ? (() => {
        const multiplier = parseInt(assortmentMultiplier) || 1
        return assortment.items.reduce(
          (sum, item) => sum + item.quantity * multiplier,
          0
        )
      })()
    : null

  // Sepete ekleme
  const handleAddToCart = async () => {
    // Önerilen Asorti için validasyon
    if (selectedAssortmentType === "recommended" && !selectedAssortment) {
      alert("Lütfen bir asorti seçiniz")
      return
    }

    // Kendin Yarat için validasyon (eğer miktar girildiyse)
    if (selectedAssortmentType === "custom" && customItems.length > 0) {
      const totalQuantity = customItems.reduce((sum, item) => sum + item.quantity, 0)
      
      // Miktar girildiyse lokasyon zorunlu
      if (totalQuantity > 0 && !selectedLocation) {
        alert("Miktar girilecekse lokasyon seçimi zorunludur")
        return
      }

      // Minimum miktar kontrolü
      if (totalQuantity > 0) {
        const getMinimumQuantity = () => {
          if (product.productGroup === "Ayakkabı") return 12
          if (product.productGroup === "Tekstil") return 6
          if (product.productGroup === "Acc&Eqp") return 5
          return 0
        }
        
        const minimum = getMinimumQuantity()
        
        if (totalQuantity < minimum) {
          alert(`Minimum toplam adet: ${minimum}`)
          return
        }
      }
    }

    // Önerilen Asorti için miktar girildiyse lokasyon kontrolü
    if (selectedAssortmentType === "recommended" && calculatedQuantity && calculatedQuantity > 0 && !selectedLocation) {
      alert("Miktar girilecekse lokasyon seçimi zorunludur")
      return
    }

    let finalAssortmentId: string | null = null
    let finalUserAssortmentId: string | null = null
    let finalQuantity: number | undefined = undefined

    // Asorti seçimi
    if (selectedAssortmentType === "recommended" && selectedAssortment && assortment) {
      finalAssortmentId = selectedAssortment
      if (calculatedQuantity !== null) {
        finalQuantity = calculatedQuantity
      }
    } else if (selectedAssortmentType === "saved" && selectedUserAssortment) {
      // Kayıtlı kullanıcı asortisi
      finalUserAssortmentId = selectedUserAssortment
      finalQuantity = customItems.reduce((sum, item) => sum + item.quantity, 0)
    } else if (selectedAssortmentType === "custom" && customItems.length > 0) {
      // Kendin Yarat asortisi
      // Önce template kaydet (eğer saveAsTemplate true ise)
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
      // Custom asorti için quantity hesapla
      finalQuantity = customItems.reduce((sum, item) => sum + item.quantity, 0)
    }

    // Sepete ekle (boş ekleme de mümkün - asorti ve lokasyon olmadan)
    try {
      const response = await fetch("/api/customer/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          assortmentId: finalAssortmentId || null,
          userAssortmentId: finalUserAssortmentId || null,
          locationId: selectedLocation || null,
          quantity: finalQuantity || (finalAssortmentId ? undefined : 1),
          addedBy: "user",
        }),
      })

      if (response.ok) {
        // Global event dispatch
        window.dispatchEvent(new CustomEvent("cartUpdated"))
        alert("Ürün sepete eklendi")
        // State'leri sıfırla
        setSelectedAssortmentType(null)
        setSelectedAssortment("")
        setAssortmentMultiplier("1")
        setSelectedLocation("")
        setCustomItems([])
        setSaveAsTemplate(false)
        setTemplateName("")
        setSelectedUserAssortment("")
      } else {
        const error = await response.json()
        alert(error.error || "Sepete ekleme hatası")
      }
    } catch (error) {
      console.error("Sepete ekleme hatası:", error)
      alert("Sepete ekleme sırasında bir hata oluştu")
    }
  }

  // Teknik özellikler (sadece dolu olanlar)
  const technicalSpecs = [
    { label: "Waterproofing", value: product.waterproofing },
    { label: "Heel Height", value: product.heelHeight },
    { label: "Carbon Plate", value: product.carbonPlate },
    { label: "Pronation Type", value: product.pronationType },
    { label: "Cushioning", value: product.cushioning },
  ].filter((spec) => spec.value)

  const currentImageUrl = selectedImageIndex !== null && images[selectedImageIndex]
    ? images[selectedImageIndex].url
    : `/api/products/${encodeURIComponent(product.code)}/image`

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-6">
          <button
            onClick={() => router.push("/customer")}
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            ← Ana Sayfa
          </button>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 lg:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Sol Taraf: Görseller */}
            <div className="space-y-4">
              {/* Ana Görsel */}
              <div className="relative w-full aspect-square bg-gray-100 rounded-lg overflow-hidden">
                {currentImageUrl ? (
                  <Image
                    src={currentImageUrl}
                    alt={product.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-contain"
                    priority
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-gray-400">Görsel yok</span>
                  </div>
                )}
              </div>

              {/* Thumbnail'ler */}
              {images.length > 1 && (
                <div className="grid grid-cols-6 gap-2">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImageIndex(idx)}
                      className={`relative aspect-square rounded-md overflow-hidden border-2 ${
                        selectedImageIndex === idx ? "border-blue-600" : "border-gray-200"
                      }`}
                    >
                      <Image
                        src={img.url}
                        alt={`${product.name} - Görsel ${idx + 1}`}
                        fill
                        sizes="(max-width: 768px) 16.66vw, 8.33vw"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sağ Taraf: Bilgiler */}
            <div className="space-y-6">
              {/* Ürün Adı */}
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">{product.name}</h1>
                <p className="text-gray-600">Ürün Kodu: {product.code}</p>
                {product.colorCode && (
                  <p className="text-gray-600">Renk: {product.colorCode} {product.colorDescription && `- ${product.colorDescription}`}</p>
                )}
              </div>

              {/* Fiyatlar */}
              <div className="border-t pt-4">
                <h2 className="text-lg font-semibold mb-3">Fiyat Bilgileri</h2>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">PSF TRY:</span>
                    <span className="font-semibold">
                      {product.psfTry ? `${product.psfTry.toLocaleString("tr-TR")} ₺` : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">PSF Döviz:</span>
                    <span className="font-semibold">
                      {product.psfCurrency
                        ? `${product.psfCurrency.price.toLocaleString("tr-TR")} ${product.psfCurrency.currency}`
                        : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">BAF TRY:</span>
                    <span className="text-gray-400 italic">Yakında eklenecek</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">BAF Döviz:</span>
                    <span className="text-gray-400 italic">Yakında eklenecek</span>
                  </div>
                </div>
              </div>

              {/* Alternatif Renkler */}
              {colorVariants.length > 0 && (
                <div className="border-t pt-4">
                  <h2 className="text-lg font-semibold mb-3">Alternatif Renkler</h2>
                  <div className="grid grid-cols-3 gap-3">
                    {colorVariants.map((variant) => (
                      <button
                        key={variant.id}
                        onClick={() => router.push(`/customer/product/${encodeURIComponent(variant.code)}`)}
                        className="p-3 border rounded-lg hover:border-blue-600 hover:shadow-md transition-all text-left"
                      >
                        <p className="font-medium text-sm">{variant.code}</p>
                        {variant.colorDescription && (
                          <p className="text-xs text-gray-600 mt-1">{variant.colorDescription}</p>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Teknik Özellikler */}
              {technicalSpecs.length > 0 && (
                <div className="border-t pt-4">
                  <h2 className="text-lg font-semibold mb-3">Teknik Özellikler</h2>
                  <div className="grid grid-cols-2 gap-3">
                    {technicalSpecs.map((spec) => (
                      <div key={spec.label}>
                        <span className="text-sm text-gray-600">{spec.label}:</span>
                        <span className="ml-2 font-medium">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Highlights */}
              <div className="border-t pt-4">
                <h2 className="text-lg font-semibold mb-3">Öne Çıkan Özellikler</h2>
                <p className="text-gray-400 italic">Yakında eklenecek</p>
              </div>

              {/* Asorti Seçimi */}
              <div className="border-t pt-4">
                <h2 className="text-lg font-semibold mb-4">Asorti Seçimi</h2>
                <div className="space-y-4">
                  <div>
                    <Label className="text-base font-medium">Asorti Tipi</Label>
                    <Select
                      value={selectedAssortmentType === "saved" ? `saved_${selectedUserAssortment}` : (selectedAssortmentType || "")}
                      onValueChange={(value: string) => {
                        if (value === "") {
                          setSelectedAssortmentType(null)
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
                          // Eğer tek asorti varsa otomatik seç
                          if (assortment) {
                            setSelectedAssortment(assortment.id)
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
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Asorti seçin" />
                      </SelectTrigger>
                      <SelectContent>
                        {product.recommendedAssortment && assortment && (
                          <SelectItem value="recommended">Önerilen Asorti</SelectItem>
                        )}
                        <SelectItem value="custom">Kendin Yarat</SelectItem>
                        {/* Kayıtlı kullanıcı asortileri */}
                        {userAssortments
                          .filter(ua => ua.productGroup === product.productGroup && ua.gender === product.gender)
                          .map(ua => (
                            <SelectItem key={ua.id} value={`saved_${ua.id}`}>
                              {ua.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Önerilen Asorti */}
                  {selectedAssortmentType === "recommended" && assortment && (
                    <div className="space-y-4 border-t pt-4">
                      <div>
                        <Label className="text-sm font-medium">Asorti Seçin</Label>
                        <Select value={selectedAssortment} onValueChange={setSelectedAssortment}>
                          <SelectTrigger className="h-10">
                            <SelectValue placeholder="Asorti seçin" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={assortment.id}>
                              {assortment.code} (Asorti Miktar: {assortment.items.reduce((sum, item) => sum + item.quantity, 0)})
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {selectedAssortment && (
                        <div className="space-y-3">
                          <div>
                            <Label className="text-sm font-medium">Asorti Katı</Label>
                            <Input
                              type="number"
                              min="1"
                              value={assortmentMultiplier}
                              onChange={(e) => setAssortmentMultiplier(e.target.value)}
                              className="mt-1 h-10"
                            />
                          </div>
                          {calculatedQuantity !== null && (
                            <div className="text-sm text-gray-700 bg-gray-50 p-3 rounded-md">
                              <span className="font-medium">Toplam Miktar: </span>
                              <span className="font-semibold text-blue-600">{calculatedQuantity}</span>
                            </div>
                          )}
                          {/* Read-only dağılım tablosu */}
                          <div className="border rounded-lg overflow-hidden">
                            <table className="w-full">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700">Beden (US)</th>
                                  <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700">Miktar</th>
                                </tr>
                              </thead>
                              <tbody>
                                {assortment.items.map((item, idx) => (
                                  <tr key={idx} className="border-t">
                                    <td className="px-4 py-2 text-sm">{item.sizeUS}</td>
                                    <td className="px-4 py-2 text-sm">{item.quantity}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Kayıtlı Asorti - Editable */}
                  {selectedAssortmentType === "saved" && selectedUserAssortment && (
                    <div className="space-y-4 border-t pt-4">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium">Seçilen Asorti</Label>
                        <span className="text-sm font-semibold text-purple-600">
                          {userAssortments.find(ua => ua.id === selectedUserAssortment)?.name}
                        </span>
                      </div>
                      
                      {productRangeItems.length > 0 ? (
                        <>
                          <p className="text-xs text-gray-500">
                            Ürün aralığındaki bedenler gösterilmektedir. Miktarları değiştirebilirsiniz.
                          </p>
                          <div className="border rounded-lg overflow-hidden">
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
                          <div className="text-sm text-gray-700 bg-purple-50 p-3 rounded-md border border-purple-200">
                            <div className="flex items-center justify-between">
                              <span className="font-medium">Toplam:</span>
                              <span className="font-semibold text-purple-600">
                                {customItems.filter(i => i.quantity > 0).length} beden, {customItems.reduce((sum, item) => sum + item.quantity, 0)} adet
                              </span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="p-3 bg-yellow-50 rounded-md border border-yellow-200">
                          <p className="text-sm text-yellow-800">
                            ⚠️ Bu ürün için beden aralığı tanımlanmamış.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Kendin Yarat - Inline */}
                  {selectedAssortmentType === "custom" && (
                    <div className="space-y-4 border-t pt-4">
                      {productRange && productRange.id ? (
                        <CustomAssortment
                          productGroup={product.productGroup}
                          gender={product.gender}
                          productRangeId={productRange.id}
                          onItemsChange={(items) => setCustomItems(items)}
                          onTemplateChange={(save, name) => {
                            setSaveAsTemplate(save)
                            setTemplateName(name || "")
                          }}
                        />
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
              </div>

              {/* Lokasyon Seçimi */}
              <div className="border-t pt-4">
                <Label className="text-base font-medium">Lokasyon Seçimi</Label>
                <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                  <SelectTrigger className="h-10 mt-2">
                    <SelectValue placeholder="Lokasyon seçin (Opsiyonel)" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.mainCustomerName}
                        {customer.locationName && ` - ${customer.locationName}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Sepete Ekle Butonu */}
              <div className="border-t pt-4">
                <Button
                  onClick={handleAddToCart}
                  className="w-full py-6 text-lg"
                >
                  Sepete Ekle
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}

