"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Download, ChevronUp, ChevronDown, Search, Edit, Trash2 } from "lucide-react"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface Role {
  id: string
  name: string
  description: string | null
  permissions: string | null
  createdAt: string
  updatedAt: string
}

interface Permission {
  key: string
  label: string
}

const PERMISSIONS: Permission[] = [
  { key: "product_upload", label: "Ürün Liste Yükleme Ekranı" },
  { key: "range_definition", label: "Aralık Tanımlama Ekranı" },
  { key: "assortment_definition", label: "Asorti Tanımlama Ekranı" },
  { key: "user_management", label: "Kullanıcı Yönetimi Ekranı" },
  { key: "segment_definition", label: "Segment Tanımlama Ekranı" },
  { key: "order_editing", label: "Sipariş Düzenleme Ekranı" },
  { key: "role_management", label: "Rol Yönetimi Ekranı" },
  { key: "customer_segment", label: "Cari Segment Tanımlama Ekranı" },
  { key: "sales_approval", label: "Satış Onay Ekranı" },
  { key: "dealer_panel", label: "Bayi Paneli" },
  { key: "banner_editing", label: "Banner Düzenleme Ekranı" },
  { key: "footer_editing", label: "Footer Düzenleme Ekranı" },
  { key: "log_reporting", label: "Log Raporlama Ekranı" },
  { key: "coupling", label: "Küpleme Ekranı" },
  { key: "order_reporting", label: "Sipariş Raporlama" },
  { key: "season_management", label: "Sezon Yönetimi" },
  { key: "product_group_selection", label: "Ürün - Grup Seçimi Ekranı" },
  { key: "sized_order_editing", label: "Bedenli Sipariş Düzenleme Ekranı" },
]

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [filteredRoles, setFilteredRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(false)
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState("")
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" } | null>(null)

  // Form state
  const [roleName, setRoleName] = useState("")
  const [selectedPermissions, setSelectedPermissions] = useState<Record<string, boolean>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  useEffect(() => {
    loadRoles()
  }, [])

  useEffect(() => {
    filterAndSortRoles()
  }, [roles, searchTerm, sortConfig, pageSize, currentPage])

  const loadRoles = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/roles")
      if (response.ok) {
        const data = await response.json()
        setRoles(data || [])
      } else {
        console.error("Rol yükleme hatası:", await response.text())
      }
    } catch (error) {
      console.error("Rol yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const filterAndSortRoles = () => {
    let filtered = [...roles]

    // Arama filtresi
    if (searchTerm) {
      filtered = filtered.filter((role) =>
        role.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Sıralama
    if (sortConfig) {
      filtered.sort((a, b) => {
        let aValue: any = a[sortConfig.key as keyof Role]
        let bValue: any = b[sortConfig.key as keyof Role]

        if (sortConfig.key === "permissions") {
          // Permissions için özel sıralama
          aValue = a.permissions ? Object.keys(JSON.parse(a.permissions)).length : 0
          bValue = b.permissions ? Object.keys(JSON.parse(b.permissions)).length : 0
        }

        if (typeof aValue === "string") {
          aValue = aValue.toLowerCase()
          bValue = bValue.toLowerCase()
        }

        if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1
        if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1
        return 0
      })
    }

    setFilteredRoles(filtered)
  }

  const handleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev?.key === key) {
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" }
      }
      return { key, direction: "asc" }
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccessMessage("")

    if (!roleName.trim()) {
      setError("Rol adı zorunludur")
      return
    }

    setLoading(true)
    try {
      const permissions = Object.fromEntries(
        Object.entries(selectedPermissions).filter(([_, value]) => value)
      )

      if (editingId) {
        // Güncelleme
        const response = await fetch(`/api/roles/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: roleName.trim(),
            permissions,
          }),
        })

        if (response.ok) {
          setSuccessMessage("Rol başarıyla güncellendi!")
          resetForm()
          loadRoles()
        } else {
          const data = await response.json()
          setError(data.error || "Rol güncellenirken bir hata oluştu")
        }
      } else {
        // Yeni oluşturma
        const response = await fetch("/api/roles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: roleName.trim(),
            permissions,
          }),
        })

        if (response.ok) {
          setSuccessMessage("Rol başarıyla oluşturuldu!")
          resetForm()
          loadRoles()
        } else {
          const data = await response.json()
          setError(data.error || "Rol oluşturulurken bir hata oluştu")
        }
      }
    } catch (error) {
      setError("Rol kaydedilirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setRoleName("")
    setSelectedPermissions({})
    setEditingId(null)
    setError("")
    setTimeout(() => setSuccessMessage(""), 3000)
  }

  const handleEdit = (role: Role) => {
    setRoleName(role.name)
    const permissions = role.permissions ? JSON.parse(role.permissions) : {}
    setSelectedPermissions(permissions)
    setEditingId(role.id)
    setError("")
    setSuccessMessage("")
  }

  const handlePermissionToggle = (key: string) => {
    setSelectedPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  const handlePermissionChange = async (roleId: string, permissionKey: string, value: boolean) => {
    const role = roles.find((r) => r.id === roleId)
    if (!role) return

    const permissions = role.permissions ? JSON.parse(role.permissions) : {}
    permissions[permissionKey] = value

    try {
      const response = await fetch(`/api/roles/${roleId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: role.name,
          permissions,
        }),
      })

      if (response.ok) {
        loadRoles()
      }
    } catch (error) {
      console.error("Yetki güncelleme hatası:", error)
    }
  }

  const getPermissionValue = (role: Role, permissionKey: string): boolean => {
    if (!role.permissions) return false
    try {
      const permissions = JSON.parse(role.permissions)
      return permissions[permissionKey] || false
    } catch {
      return false
    }
  }

  const handleDelete = async (roleId: string, roleName: string) => {
    if (!confirm(`"${roleName}" rolünü silmek istediğinize emin misiniz?`)) {
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/roles/${roleId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        setSuccessMessage("Rol başarıyla silindi!")
        loadRoles()
        setTimeout(() => setSuccessMessage(""), 3000)
      } else {
        const data = await response.json()
        setError(data.error || "Rol silinirken bir hata oluştu")
      }
    } catch (error) {
      setError("Rol silinirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleSeedRoles = async () => {
    if (!confirm("Tüm standart rolleri yüklemek/güncellemek istediğinize emin misiniz?")) {
      return
    }

    setLoading(true)
    setError("")
    setSuccessMessage("")

    try {
      const response = await fetch("/api/roles/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })

      if (response.ok) {
        const data = await response.json()
        setSuccessMessage(`Roller başarıyla yüklendi/güncellendi! (${data.results.length} rol işlendi)`)
        loadRoles()
        setTimeout(() => setSuccessMessage(""), 5000)
      } else {
        const errorData = await response.json()
        setError(errorData.error || "Roller yüklenirken bir hata oluştu")
      }
    } catch (error) {
      setError("Roller yüklenirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  // Sayfalama
  const totalPages = Math.ceil(filteredRoles.length / pageSize)
  const indexOfFirstRole = (currentPage - 1) * pageSize
  const indexOfLastRole = indexOfFirstRole + pageSize
  const currentRoles = filteredRoles.slice(indexOfFirstRole, indexOfLastRole)

  // Export functions
  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredRoles.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = filteredRoles.map((role) => {
      const permissions = role.permissions ? JSON.parse(role.permissions) : {}
      const row: any = {
        "Rol Adı": role.name,
      }
      PERMISSIONS.forEach((perm) => {
        row[perm.label] = permissions[perm.key] ? "Evet" : "Hayır"
      })
      return row
    })

    if (format === "copy") {
      const text = data.map((row) => Object.values(row).join("\t")).join("\n")
      await navigator.clipboard.writeText(text)
      alert("Veriler panoya kopyalandı")
    } else if (format === "csv") {
      const csv = [Object.keys(data[0]).join(","), ...data.map((row) => Object.values(row).join(","))].join("\n")
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "roller.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Roller")
      XLSX.writeFile(wb, "roller.xlsx")
    } else if (format === "pdf") {
      const doc = new jsPDF("landscape")
      const tableData = filteredRoles.map((role) => {
        const permissions = role.permissions ? JSON.parse(role.permissions) : {}
        const row: any[] = [role.name]
        PERMISSIONS.forEach((perm) => {
          row.push(permissions[perm.key] ? "Evet" : "Hayır")
        })
        return row
      })
      const headers = ["Rol Adı", ...PERMISSIONS.map((p) => p.label)]
      ;(doc as any).autoTable({
        head: [headers],
        body: tableData,
        styles: { fontSize: 7 },
        headStyles: { fillColor: [59, 130, 246] },
      })
      doc.save("roller.pdf")
    }
  }

  // Permissions'ı 3 sütuna böl
  const permissionsPerColumn = Math.ceil(PERMISSIONS.length / 3)
  const column1 = PERMISSIONS.slice(0, permissionsPerColumn)
  const column2 = PERMISSIONS.slice(permissionsPerColumn, permissionsPerColumn * 2)
  const column3 = PERMISSIONS.slice(permissionsPerColumn * 2)

  return (
    <div>
      <h1 className="text-3xl font-bold mb-4">Rol Yönetimi</h1>

      {/* Rol Oluşturma/Düzenleme Formu */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Rol {editingId ? "Düzenle" : "Oluştur"}</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="block text-sm font-medium mb-2">
                Rol Adı<span className="text-red-500">*</span>
              </label>
              <Input
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="Rol adı girin"
                className="max-w-md"
              />
            </div>

            <div className="mb-3">
              <label className="block text-sm font-medium mb-2">
                Yetki Grubu Tanımlama<span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-3 gap-3 border rounded-lg p-3">
                {/* Sütun 1 */}
                <div>
                  {column1.map((permission) => (
                    <label key={permission.key} className="flex items-center space-x-2 mb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPermissions[permission.key] || false}
                        onChange={() => handlePermissionToggle(permission.key)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm">{permission.label}</span>
                    </label>
                  ))}
                </div>

                {/* Sütun 2 */}
                <div>
                  {column2.map((permission) => (
                    <label key={permission.key} className="flex items-center space-x-2 mb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPermissions[permission.key] || false}
                        onChange={() => handlePermissionToggle(permission.key)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm">{permission.label}</span>
                    </label>
                  ))}
                </div>

                {/* Sütun 3 */}
                <div>
                  {column3.map((permission) => (
                    <label key={permission.key} className="flex items-center space-x-2 mb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPermissions[permission.key] || false}
                        onChange={() => handlePermissionToggle(permission.key)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-sm">{permission.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="mb-3 p-2 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm">
                {successMessage}
              </div>
            )}

            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                {editingId ? "Rol Güncelle" : "Rol Oluştur"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  Vazgeç
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Rol Listesi */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Rol Listesi</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {/* Export ve Sayfalama Kontrolleri */}
          <div className="flex justify-between items-center mb-3">
            <div className="flex gap-2 items-center">
              <Button variant="outline" onClick={() => handleExport("copy")} size="sm">
                Copy
              </Button>
              <Button variant="outline" onClick={() => handleExport("csv")} size="sm">
                CSV
              </Button>
              <Button variant="outline" onClick={() => handleExport("excel")} size="sm">
                Excel
              </Button>
              <Button variant="outline" onClick={() => handleExport("pdf")} size="sm">
                PDF
              </Button>
              <div className="flex items-center gap-2 ml-4">
                <label className="text-sm text-gray-600">Sayfada</label>
                <select
                  value={pageSize === -1 ? -1 : pageSize}
                  onChange={(e) => {
                    const value = e.target.value === "-1" ? -1 : Number(e.target.value)
                    setPageSize(value)
                    setCurrentPage(1)
                  }}
                  className="border rounded px-2 py-1 text-sm"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={-1}>Tümü</option>
                </select>
                <label className="text-sm text-gray-600">Kayıt Göster</label>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-gray-400" />
              <Input
                placeholder="Bul:"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setCurrentPage(1)
                }}
                className="w-64"
              />
            </div>
          </div>

          {/* Tablo */}
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full border-collapse min-w-full">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border p-1.5 text-left w-16">
                    <div className="flex items-center gap-1">
                      <span className="text-xs">Seçim</span>
                    </div>
                  </th>
                  <th className="border p-1.5 text-left min-w-[100px]">
                    <button
                      onClick={() => handleSort("name")}
                      className="flex items-center gap-1 hover:text-blue-600"
                    >
                      <span className="text-xs">Rol Adı</span>
                      {sortConfig?.key === "name" ? (
                        sortConfig.direction === "asc" ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )
                      ) : (
                        <div className="flex flex-col">
                          <ChevronUp className="w-3 h-3 -mb-1 opacity-50" />
                          <ChevronDown className="w-3 h-3 opacity-50" />
                        </div>
                      )}
                    </button>
                  </th>
                  {PERMISSIONS.map((permission) => (
                    <th key={permission.key} className="border p-1.5 text-left min-w-[130px] max-w-[150px]">
                      <button
                        onClick={() => handleSort(`permission_${permission.key}`)}
                        className="flex items-start gap-1 hover:text-blue-600 w-full text-left"
                      >
                        <span className="text-xs leading-tight break-words">{permission.label}</span>
                        <div className="flex flex-col flex-shrink-0 mt-0.5">
                          <ChevronUp className="w-3 h-3 -mb-1 opacity-50" />
                          <ChevronDown className="w-3 h-3 opacity-50" />
                        </div>
                      </button>
                    </th>
                  ))}
                  <th className="border p-1.5 text-left min-w-[140px]">
                    <span className="text-xs">İşlemler</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={PERMISSIONS.length + 3} className="border p-4 text-center text-gray-500">
                      Yükleniyor...
                    </td>
                  </tr>
                ) : currentRoles.length === 0 ? (
                  <tr>
                    <td colSpan={PERMISSIONS.length + 3} className="border p-4 text-center text-gray-500">
                      Rol bulunamadı
                    </td>
                  </tr>
                ) : (
                  currentRoles.map((role) => (
                    <tr key={role.id} className="hover:bg-gray-50">
                      <td className="border p-1.5">
                        <input type="checkbox" className="w-4 h-4" />
                      </td>
                      <td className="border p-1.5">
                        <button
                          onClick={() => handleEdit(role)}
                          className="text-blue-600 hover:underline text-xs"
                        >
                          {role.name}
                        </button>
                      </td>
                      {PERMISSIONS.map((permission) => (
                        <td key={permission.key} className="border p-1.5">
                          <select
                            value={getPermissionValue(role, permission.key) ? "Evet" : "Hayır"}
                            onChange={(e) =>
                              handlePermissionChange(
                                role.id,
                                permission.key,
                                e.target.value === "Evet"
                              )
                            }
                            className="w-full border rounded px-1.5 py-0.5 text-xs"
                          >
                            <option value="Hayır">Hayır</option>
                            <option value="Evet">Evet</option>
                          </select>
                        </td>
                      ))}
                      <td className="border p-1.5">
                        <div className="flex gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(role)}
                            className="flex items-center gap-1 text-xs px-2 py-1"
                          >
                            <Edit className="w-3 h-3" />
                            Düzenle
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDelete(role.id, role.name)}
                            className="flex items-center gap-1 text-xs px-2 py-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            Sil
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Sayfalama */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center mt-4">
              <div className="text-sm text-gray-600">
                {indexOfFirstRole + 1}-{Math.min(indexOfLastRole, filteredRoles.length)} / {filteredRoles.length} kayıt
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  Önceki
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Sonraki
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
