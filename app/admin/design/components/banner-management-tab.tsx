"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Upload, Edit, Trash2, Plus, X } from "lucide-react"
import Image from "next/image"

interface Banner {
  id: string
  name: string
  description?: string
  imageUrl: string
  linkUrl?: string
  order: number
  isActive: boolean
}

export default function BannerManagementTab() {
  const [banners, setBanners] = useState<Banner[]>([])
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    linkUrl: "",
    order: 0,
    file: null as File | null,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    loadBanners()
  }, [])

  const loadBanners = async () => {
    try {
      const response = await fetch("/api/admin/design/banners")
      if (response.ok) {
        const data = await response.json()
        setBanners(data)
      }
    } catch (error) {
      console.error("Banner'lar yüklenirken hata:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setSuccess("")

    try {
      const formDataToSend = new FormData()
      formDataToSend.append("name", formData.name)
      formDataToSend.append("description", formData.description || "")
      formDataToSend.append("linkUrl", formData.linkUrl || "")
      formDataToSend.append("order", formData.order.toString())
      if (formData.file) {
        formDataToSend.append("file", formData.file)
      }

      const url = editingBanner
        ? `/api/admin/design/banners/${editingBanner.id}`
        : "/api/admin/design/banners"
      const method = editingBanner ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        body: formDataToSend,
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess(editingBanner ? "Banner güncellendi!" : "Banner eklendi!")
        resetForm()
        loadBanners()
        setTimeout(() => setSuccess(""), 3000)
      } else {
        setError(data.error || "Bir hata oluştu")
      }
    } catch (error) {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.")
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      linkUrl: "",
      order: 0,
      file: null,
    })
    setEditingBanner(null)
    setShowForm(false)
  }

  const handleEdit = (banner: Banner) => {
    setEditingBanner(banner)
    setFormData({
      name: banner.name,
      description: banner.description || "",
      linkUrl: banner.linkUrl || "",
      order: banner.order,
      file: null,
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Bu banner'ı silmek istediğinize emin misiniz?")) return

    try {
      const response = await fetch(`/api/admin/design/banners/${id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        setSuccess("Banner silindi!")
        loadBanners()
        setTimeout(() => setSuccess(""), 3000)
      } else {
        setError("Banner silinirken bir hata oluştu")
      }
    } catch (error) {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.")
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Banner Yönetimi</CardTitle>
            <CardDescription>
              Bayi panelinde gösterilecek banner'ları yönetin
            </CardDescription>
          </div>
          <Button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2">
            {showForm ? (
              <>
                <X className="w-4 h-4" />
                İptal
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Yeni Banner
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Form */}
        {showForm && (
          <form onSubmit={handleSubmit} className="space-y-4 p-4 border rounded-lg">
            <div>
              <label className="text-sm font-medium">Banner Adı</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium">Açıklama</label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Link URL (Opsiyonel)</label>
              <Input
                value={formData.linkUrl}
                onChange={(e) => setFormData({ ...formData, linkUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>
            <div>
              <label className="text-sm font-medium">Sıra</label>
              <Input
                type="number"
                value={formData.order}
                onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Görsel {editingBanner && "(Yeni görsel yüklemek için seçin)"}</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setFormData({ ...formData, file: e.target.files?.[0] || null })
                }
                className="w-full text-sm"
                required={!editingBanner}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                {editingBanner ? "Güncelle" : "Kaydet"}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                İptal
              </Button>
            </div>
          </form>
        )}

        {/* Banner Listesi */}
        <div className="space-y-4">
          <h3 className="font-medium">Mevcut Banner'lar</h3>
          {banners.length === 0 ? (
            <p className="text-sm text-gray-500">Henüz banner eklenmemiş</p>
          ) : (
            banners.map((banner) => (
              <div
                key={banner.id}
                className="flex items-center gap-4 p-4 border rounded-lg"
              >
                <div className="relative w-32 h-20 border rounded overflow-hidden bg-gray-100">
                  <Image src={banner.imageUrl} alt={banner.name} fill className="object-cover" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium">{banner.name}</h3>
                  {banner.description && (
                    <p className="text-sm text-gray-500">{banner.description}</p>
                  )}
                  {banner.linkUrl && (
                    <a
                      href={banner.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 hover:underline"
                    >
                      {banner.linkUrl}
                    </a>
                  )}
                  <p className="text-xs text-gray-400">Sıra: {banner.order}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(banner)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(banner.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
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

