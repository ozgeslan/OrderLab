"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Plus, Edit, Trash2, X } from "lucide-react"

interface HomePageProductGroup {
  id: string
  name: string
  description?: string
  order: number
  isActive: boolean
}

export default function HomePageProductGroupsTab() {
  const [groups, setGroups] = useState<HomePageProductGroup[]>([])
  const [editingGroup, setEditingGroup] = useState<HomePageProductGroup | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    order: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    loadGroups()
  }, [])

  const loadGroups = async () => {
    try {
      const response = await fetch("/api/admin/design/homepage-product-groups")
      if (response.ok) {
        const data = await response.json()
        setGroups(data)
      }
    } catch (error) {
      console.error("Gruplar yüklenirken hata:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setSuccess("")

    try {
      const url = editingGroup
        ? `/api/admin/design/homepage-product-groups/${editingGroup.id}`
        : "/api/admin/design/homepage-product-groups"
      const method = editingGroup ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess(editingGroup ? "Grup güncellendi!" : "Grup eklendi!")
        resetForm()
        loadGroups()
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
    setFormData({ name: "", description: "", order: 0 })
    setEditingGroup(null)
    setShowForm(false)
  }

  const handleEdit = (group: HomePageProductGroup) => {
    setEditingGroup(group)
    setFormData({
      name: group.name,
      description: group.description || "",
      order: group.order,
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Bu grubu silmek istediğinize emin misiniz?")) return

    try {
      const response = await fetch(`/api/admin/design/homepage-product-groups/${id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        setSuccess("Grup silindi!")
        loadGroups()
        setTimeout(() => setSuccess(""), 3000)
      } else {
        setError("Grup silinirken bir hata oluştu")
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
            <CardTitle>Ana Sayfa Ürün Grupları (Banner Tanımları)</CardTitle>
            <CardDescription>
              Ana sayfada gösterilecek ürün gruplarını tanımlayın (Örn: Çok Satanlar, Yeni Ürünler)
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
                Yeni Grup
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {showForm && (
          <form onSubmit={handleSubmit} className="space-y-4 p-4 border rounded-lg">
            <div>
              <label className="text-sm font-medium">Grup Adı</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Örn: Çok Satanlar"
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
              <label className="text-sm font-medium">Sıra</label>
              <Input
                type="number"
                value={formData.order}
                onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                {editingGroup ? "Güncelle" : "Kaydet"}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                İptal
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          <h3 className="font-medium">Mevcut Gruplar</h3>
          {groups.length === 0 ? (
            <p className="text-sm text-gray-500">Henüz grup eklenmemiş</p>
          ) : (
            groups.map((group) => (
              <div
                key={group.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div>
                  <h3 className="font-medium">{group.name}</h3>
                  {group.description && (
                    <p className="text-sm text-gray-500">{group.description}</p>
                  )}
                  <p className="text-xs text-gray-400">Sıra: {group.order}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleEdit(group)}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(group.id)}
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

