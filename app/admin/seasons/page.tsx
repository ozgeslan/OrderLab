"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Download, ChevronDown, X, Search, Save, XCircle, Plus } from "lucide-react"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface Season {
  id: string
  code: string
  name: string
  markupSeason: string | null
  visibleToCustomer: boolean
  status: string
  createdAt: string
  updatedAt: string
}

export default function SeasonsPage() {
  const [seasons, setSeasons] = useState<Season[]>([])
  const [filteredSeasons, setFilteredSeasons] = useState<Season[]>([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editData, setEditData] = useState<Partial<Season>>({})
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newSeason, setNewSeason] = useState({
    code: "",
    name: "",
    markupSeason: "",
    visibleToCustomer: false,
    status: "Aktif",
  })
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [filters, setFilters] = useState({
    code: [] as string[],
    name: [] as string[],
    markupSeason: [] as string[],
    status: [] as string[],
    visibleToCustomer: [] as string[],
  })
  const [openDropdowns, setOpenDropdowns] = useState({
    code: false,
    name: false,
    markupSeason: false,
    status: false,
    visibleToCustomer: false,
  })
  const [searchTerms, setSearchTerms] = useState({
    code: "",
    name: "",
    markupSeason: "",
    status: "",
    visibleToCustomer: "",
  })
  const dropdownRefs = {
    code: useRef<HTMLDivElement>(null),
    name: useRef<HTMLDivElement>(null),
    markupSeason: useRef<HTMLDivElement>(null),
    status: useRef<HTMLDivElement>(null),
    visibleToCustomer: useRef<HTMLDivElement>(null),
  }

  useEffect(() => {
    loadSeasons()
  }, [])

  useEffect(() => {
    applyFilters()
  }, [seasons, searchTerm, filters, searchTerms])

  // Form alanları değiştiğinde hata mesajını temizle - useRef ile closure sorununu çöz
  const errorRef = useRef(error)
  useEffect(() => {
    errorRef.current = error
  }, [error])

  useEffect(() => {
    // Herhangi bir form alanı değiştiğinde hata mesajını temizle
    if (errorRef.current) {
      setError("")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newSeason.code, newSeason.name, newSeason.markupSeason])

  // Dropdown dışına tıklandığında kapat
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      Object.entries(dropdownRefs).forEach(([key, ref]) => {
        if (ref.current && !ref.current.contains(event.target as Node)) {
          setOpenDropdowns((prev) => ({ ...prev, [key]: false }))
        }
      })
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const loadSeasons = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/seasons")
      if (response.ok) {
        const data = await response.json()
        setSeasons(data)
        setFilteredSeasons(data)
      } else {
        setError("Sezonlar yüklenirken bir hata oluştu")
      }
    } catch (error) {
      console.error("Sezon yükleme hatası:", error)
      setError("Sezonlar yüklenirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const applyFilters = () => {
    let filtered = [...seasons]

    // Genel arama
    if (searchTerm) {
      filtered = filtered.filter(
        (season) =>
          season.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          season.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (season.markupSeason?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false)
      )
    }

    // Sütun bazlı filtreler
    if (filters.code.length > 0) {
      filtered = filtered.filter((season) => filters.code.includes(season.code))
    }
    if (filters.name.length > 0) {
      filtered = filtered.filter((season) => filters.name.includes(season.name))
    }
    if (filters.markupSeason.length > 0) {
      filtered = filtered.filter((season) => {
        const markupValue = season.markupSeason || "-"
        return filters.markupSeason.includes(markupValue)
      })
    }
    if (filters.status.length > 0) {
      filtered = filtered.filter((season) => filters.status.includes(season.status))
    }
    if (filters.visibleToCustomer.length > 0) {
      filtered = filtered.filter((season) => {
        const visibleValue = season.visibleToCustomer ? "Evet" : "Hayır"
        return filters.visibleToCustomer.includes(visibleValue)
      })
    }

    // Sütun bazlı arama terimleri
    if (searchTerms.code) {
      filtered = filtered.filter((season) =>
        season.code.toLowerCase().includes(searchTerms.code.toLowerCase())
      )
    }
    if (searchTerms.name) {
      filtered = filtered.filter((season) =>
        season.name.toLowerCase().includes(searchTerms.name.toLowerCase())
      )
    }
    if (searchTerms.markupSeason) {
      filtered = filtered.filter((season) => {
        const markupValue = season.markupSeason || ""
        return markupValue.toLowerCase().includes(searchTerms.markupSeason.toLowerCase())
      })
    }
    if (searchTerms.status) {
      filtered = filtered.filter((season) =>
        season.status.toLowerCase().includes(searchTerms.status.toLowerCase())
      )
    }

    setFilteredSeasons(filtered)
    setCurrentPage(1)
  }

  const getUniqueValues = (field: "code" | "name" | "markupSeason" | "status" | "visibleToCustomer") => {
    const values = new Set<string>()
    seasons.forEach((season) => {
      if (field === "code") {
        values.add(season.code)
      } else if (field === "name") {
        values.add(season.name)
      } else if (field === "markupSeason") {
        values.add(season.markupSeason || "-")
      } else if (field === "status") {
        values.add(season.status)
      } else if (field === "visibleToCustomer") {
        values.add(season.visibleToCustomer ? "Evet" : "Hayır")
      }
    })
    return Array.from(values).sort()
  }

  const toggleDropdown = (field: keyof typeof openDropdowns) => {
    setOpenDropdowns((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  const toggleFilter = (field: keyof typeof filters, value: string) => {
    setFilters((prev) => {
      const currentFilters = prev[field]
      if (currentFilters.includes(value)) {
        return {
          ...prev,
          [field]: currentFilters.filter((v) => v !== value),
        }
      } else {
        return {
          ...prev,
          [field]: [...currentFilters, value],
        }
      }
    })
  }

  const clearFilter = (field: keyof typeof filters) => {
    setFilters((prev) => ({ ...prev, [field]: [] }))
    setSearchTerms((prev) => ({ ...prev, [field]: "" }))
  }

  const handleEdit = (season: Season) => {
    setEditingId(season.id)
    setEditData({
      code: season.code,
      name: season.name, // Name alanı da düzenlenebilir olmalı
      markupSeason: season.markupSeason,
      visibleToCustomer: season.visibleToCustomer,
      status: season.status,
    })
    setError("")
    setSuccess("")
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditData({})
    setError("")
    setSuccess("")
  }

  const handleCreate = async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault()
    }
    
    setError("")
    setSuccess("")

    // Debug: State değerlerini kontrol et
    console.log("handleCreate - newSeason state:", newSeason)
    console.log("handleCreate - code:", newSeason.code, "type:", typeof newSeason.code)
    console.log("handleCreate - name:", newSeason.name, "type:", typeof newSeason.name)
    console.log("handleCreate - markupSeason:", newSeason.markupSeason, "type:", typeof newSeason.markupSeason)

    // Trim kontrolü ekle - boşluk karakterleri de boş sayılmalı
    const trimmedCode = (newSeason.code || "").toString().trim()
    const trimmedName = (newSeason.name || "").toString().trim()
    const trimmedMarkup = (newSeason.markupSeason || "").toString().trim()

    console.log("handleCreate - trimmed values:", { trimmedCode, trimmedName, trimmedMarkup })

    if (!trimmedCode || !trimmedName || !trimmedMarkup) {
      console.log("handleCreate - Validation failed")
      setError("Sezon kodu, adı ve markup sezonu zorunludur")
      return
    }
    
    console.log("handleCreate - Validation passed, proceeding with API call")

    try {
      const response = await fetch("/api/seasons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: trimmedCode,
          name: trimmedName,
          markupSeason: trimmedMarkup,
          visibleToCustomer: newSeason.visibleToCustomer,
          status: newSeason.status,
        }),
      })

      if (response.ok) {
        const createdSeason = await response.json()
        setSeasons((prev) => [...prev, createdSeason])
        setNewSeason({
          code: "",
          name: "",
          markupSeason: "",
          visibleToCustomer: false,
          status: "Aktif",
        })
        setShowCreateForm(false)
        setError("") // Hata mesajını temizle
        setSuccess("Sezon başarıyla oluşturuldu")
        setTimeout(() => setSuccess(""), 3000)
      } else {
        const errorData = await response.json()
        setError(errorData.error || "Sezon oluşturulurken bir hata oluştu")
      }
    } catch (error) {
      console.error("Oluşturma hatası:", error)
      setError("Sezon oluşturulurken bir hata oluştu")
    }
  }

  const handleSave = async (id: string) => {
    setError("")
    setSuccess("")

    if (!editData.code || !editData.name || !editData.markupSeason) {
      setError("Sezon kodu, adı ve markup sezonu zorunludur")
      return
    }

    try {
      const response = await fetch(`/api/seasons/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(editData),
      })

      if (response.ok) {
        const updatedSeason = await response.json()
        setSeasons((prev) =>
          prev.map((s) => (s.id === id ? updatedSeason : s))
        )
        setEditingId(null)
        setEditData({})
        setSuccess("Sezon başarıyla güncellendi")
        setTimeout(() => setSuccess(""), 3000)
      } else {
        const errorData = await response.json()
        setError(errorData.error || "Güncelleme sırasında bir hata oluştu")
      }
    } catch (error) {
      console.error("Güncelleme hatası:", error)
      setError("Güncelleme sırasında bir hata oluştu")
    }
  }

  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredSeasons.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = filteredSeasons.map((season) => ({
      "Sezon Kodu": season.code,
      "Sezon Adı": season.name,
      "Markup Sezonu": season.markupSeason || "-",
      "Aktif/Pasif": season.status,
      "Müşteride Gözüksün": season.visibleToCustomer ? "Evet" : "Hayır",
      "Oluşturma Tarihi": new Date(season.createdAt).toLocaleDateString("tr-TR"),
      "Güncelleme Tarihi": new Date(season.updatedAt).toLocaleDateString("tr-TR"),
    }))

    if (format === "copy") {
      const text = data
        .map((row) => Object.values(row).join("\t"))
        .join("\n")
      await navigator.clipboard.writeText(text)
      alert("Veriler panoya kopyalandı")
    } else if (format === "csv") {
      const csv = [
        Object.keys(data[0]).join(","),
        ...data.map((row) => Object.values(row).join(",")),
      ].join("\n")
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "sezon-listesi.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Sezonlar")
      XLSX.writeFile(wb, "sezon-listesi.xlsx")
    } else if (format === "pdf") {
      const doc = new jsPDF()
      ;(doc as any).autoTable({
        head: [Object.keys(data[0])],
        body: data.map((row) => Object.values(row)),
      })
      doc.save("sezon-listesi.pdf")
    }
  }

  const uniqueCodes = getUniqueValues("code")
  const uniqueNames = getUniqueValues("name")
  const uniqueMarkupSeasons = getUniqueValues("markupSeason")
  const uniqueStatuses = getUniqueValues("status")
  const uniqueVisibleToCustomer = getUniqueValues("visibleToCustomer")

  // Tüm sezon kodlarını Markup Sezonu dropdown'u için al
  const allSeasonCodes = seasons.map((s) => s.code).sort()

  const paginatedSeasons =
    pageSize === -1
      ? filteredSeasons
      : filteredSeasons.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const totalPages = pageSize === -1 ? 1 : Math.ceil(filteredSeasons.length / pageSize)

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Sezon Yönetimi</h1>

      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded">
          {success}
        </div>
      )}

      {/* Yeni Sezon Ekleme Formu */}
      {showCreateForm && (
        <Card className="mb-6">
          <CardHeader>
            <div>
              <CardTitle>Yeni Sezon Ekle</CardTitle>
              <CardDescription>Yeni bir sezon oluşturun</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleCreate(e)
              }}
            >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Sezon Kodu <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  value={newSeason.code || ""}
                  onChange={(e) => {
                    const value = e.target.value
                    console.log("Code input onChange:", value)
                    setNewSeason((prev) => {
                      const updated = { ...prev, code: value }
                      console.log("Code state updated:", updated)
                      return updated
                    })
                    setError("") // Input değiştiğinde hata mesajını temizle
                  }}
                  placeholder="Örn: SS24"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  Sezon Adı <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  value={newSeason.name || ""}
                  onChange={(e) => {
                    const value = e.target.value
                    console.log("Name input onChange:", value)
                    setNewSeason((prev) => {
                      const updated = { ...prev, name: value }
                      console.log("Name state updated:", updated)
                      return updated
                    })
                    setError("") // Input değiştiğinde hata mesajını temizle
                  }}
                  placeholder="Örn: 2024 Yaz Sezonu"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  Markup Sezonu <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  value={newSeason.markupSeason || ""}
                  onChange={(e) => {
                    const value = e.target.value
                    console.log("MarkupSeason input onChange:", value)
                    setNewSeason((prev) => {
                      const updated = { ...prev, markupSeason: value }
                      console.log("MarkupSeason state updated:", updated)
                      return updated
                    })
                    setError("") // Input değiştiğinde hata mesajını temizle
                  }}
                  placeholder="Markup sezonu girin"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Durum</label>
                <select
                  value={newSeason.status}
                  onChange={(e) =>
                    setNewSeason((prev) => ({
                      ...prev,
                      status: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border rounded-md"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Pasif">Pasif</option>
                </select>
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="visibleToCustomer"
                  checked={newSeason.visibleToCustomer}
                  onChange={(e) =>
                    setNewSeason((prev) => ({
                      ...prev,
                      visibleToCustomer: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 mr-2"
                />
                <label htmlFor="visibleToCustomer" className="text-sm font-medium">
                  Müşteride Gözüksün
                </label>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
                Sezon Ekle
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setShowCreateForm(false)
                  setError("") // Hata mesajını temizle
                  setNewSeason({
                    code: "",
                    name: "",
                    markupSeason: "",
                    visibleToCustomer: false,
                    status: "Aktif",
                  })
                }}
                variant="outline"
              >
                İptal
              </Button>
            </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Sezon Listesi</CardTitle>
            <CardDescription>
              Sezonları görüntüleyin ve düzenleyin
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <Button
              onClick={() => {
                setShowCreateForm(!showCreateForm)
                if (!showCreateForm) {
                  setError("") // Form açılırken hata mesajını temizle
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white mb-3"
              size="sm"
            >
              <Plus className="w-4 h-4 mr-2" />
              {showCreateForm ? "Gizle" : "Yeni Sezon Ekle"}
            </Button>
          </div>

          {/* Export, Sayfa Kayıt Sayısı ve Arama */}
          <div className="mb-4 flex justify-between items-center gap-4">
            <div className="flex gap-2 items-center">
              <Button
                onClick={() => handleExport("copy")}
                disabled={filteredSeasons.length === 0}
                variant="outline"
                size="sm"
              >
                Copy
              </Button>
              <Button
                onClick={() => handleExport("csv")}
                disabled={filteredSeasons.length === 0}
                variant="outline"
                size="sm"
              >
                CSV
              </Button>
              <Button
                onClick={() => handleExport("excel")}
                disabled={filteredSeasons.length === 0}
                variant="outline"
                size="sm"
              >
                Excel
              </Button>
              <Button
                onClick={() => handleExport("pdf")}
                disabled={filteredSeasons.length === 0}
                variant="outline"
                size="sm"
              >
                PDF
              </Button>
              <div className="flex items-center gap-2 ml-4">
                <label className="text-sm text-gray-600">Sayfada</label>
                <select
                  value={pageSize === -1 ? "all" : pageSize}
                  onChange={(e) => {
                    const value = e.target.value === "all" ? -1 : Number(e.target.value)
                    setPageSize(value)
                    setCurrentPage(1)
                  }}
                  className="px-2 py-1 border rounded text-sm"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value="all">Tümü</option>
                </select>
                <label className="text-sm text-gray-600">Kayıt Göster</label>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Bul:"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-64"
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-8">Yükleniyor...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-full">
                <thead>
                  <tr className="border-b bg-gray-100">
                    <th className="text-left p-2 font-semibold">Sezon Kodu</th>
                    <th className="text-left p-2 font-semibold">Markup Sezonu</th>
                    <th className="text-left p-2 font-semibold">Aktif/Pasif</th>
                    <th className="text-left p-2 font-semibold">Müşteride Gözüksün</th>
                    <th className="text-left p-2 font-semibold">İşlem</th>
                  </tr>
                  <tr className="border-b bg-gray-50">
                    <td className="p-2">
                      <div className="relative" ref={dropdownRefs.code}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={searchTerms.code}
                            onChange={(e) => {
                              setSearchTerms((prev) => ({ ...prev, code: e.target.value }))
                              setOpenDropdowns((prev) => ({ ...prev, code: true }))
                            }}
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, code: true }))}
                            placeholder={filters.code.length > 0 ? `${filters.code.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("code")}
                          />
                        </div>
                        {openDropdowns.code && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueCodes.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.code.includes(value)}
                                  onChange={() => toggleFilter("code", value)}
                                  className="mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                            {filters.code.length > 0 && (
                              <div className="border-t p-2">
                                <button
                                  onClick={() => clearFilter("code")}
                                  className="text-sm text-blue-600 hover:underline"
                                >
                                  Filtreyi Temizle
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="relative" ref={dropdownRefs.name}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={searchTerms.name}
                            onChange={(e) => {
                              setSearchTerms((prev) => ({ ...prev, name: e.target.value }))
                              setOpenDropdowns((prev) => ({ ...prev, name: true }))
                            }}
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, name: true }))}
                            placeholder={filters.name.length > 0 ? `${filters.name.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("name")}
                          />
                        </div>
                        {openDropdowns.name && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueNames.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.name.includes(value)}
                                  onChange={() => toggleFilter("name", value)}
                                  className="mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                            {filters.name.length > 0 && (
                              <div className="border-t p-2">
                                <button
                                  onClick={() => clearFilter("name")}
                                  className="text-sm text-blue-600 hover:underline"
                                >
                                  Filtreyi Temizle
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="relative" ref={dropdownRefs.markupSeason}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={searchTerms.markupSeason}
                            onChange={(e) => {
                              setSearchTerms((prev) => ({ ...prev, markupSeason: e.target.value }))
                              setOpenDropdowns((prev) => ({ ...prev, markupSeason: true }))
                            }}
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, markupSeason: true }))}
                            placeholder={filters.markupSeason.length > 0 ? `${filters.markupSeason.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("markupSeason")}
                          />
                        </div>
                        {openDropdowns.markupSeason && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueMarkupSeasons.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.markupSeason.includes(value)}
                                  onChange={() => toggleFilter("markupSeason", value)}
                                  className="mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                            {filters.markupSeason.length > 0 && (
                              <div className="border-t p-2">
                                <button
                                  onClick={() => clearFilter("markupSeason")}
                                  className="text-sm text-blue-600 hover:underline"
                                >
                                  Filtreyi Temizle
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="relative" ref={dropdownRefs.status}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={searchTerms.status}
                            onChange={(e) => {
                              setSearchTerms((prev) => ({ ...prev, status: e.target.value }))
                              setOpenDropdowns((prev) => ({ ...prev, status: true }))
                            }}
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, status: true }))}
                            placeholder={filters.status.length > 0 ? `${filters.status.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("status")}
                          />
                        </div>
                        {openDropdowns.status && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueStatuses.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.status.includes(value)}
                                  onChange={() => toggleFilter("status", value)}
                                  className="mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                            {filters.status.length > 0 && (
                              <div className="border-t p-2">
                                <button
                                  onClick={() => clearFilter("status")}
                                  className="text-sm text-blue-600 hover:underline"
                                >
                                  Filtreyi Temizle
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="relative" ref={dropdownRefs.visibleToCustomer}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            placeholder={filters.visibleToCustomer.length > 0 ? `${filters.visibleToCustomer.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                            readOnly
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, visibleToCustomer: true }))}
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("visibleToCustomer")}
                          />
                        </div>
                        {openDropdowns.visibleToCustomer && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueVisibleToCustomer.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.visibleToCustomer.includes(value)}
                                  onChange={() => toggleFilter("visibleToCustomer", value)}
                                  className="mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                            {filters.visibleToCustomer.length > 0 && (
                              <div className="border-t p-2">
                                <button
                                  onClick={() => clearFilter("visibleToCustomer")}
                                  className="text-sm text-blue-600 hover:underline"
                                >
                                  Filtreyi Temizle
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2"></td>
                  </tr>
                </thead>
                <tbody>
                  {paginatedSeasons.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-gray-500">
                        Sezon bulunamadı
                      </td>
                    </tr>
                  ) : (
                    paginatedSeasons.map((season) => (
                      <tr key={season.id} className="border-b hover:bg-gray-50">
                        <td className="p-2">
                          {editingId === season.id ? (
                            <input
                              type="text"
                              value={editData.code || ""}
                              onChange={(e) =>
                                setEditData((prev) => ({ ...prev, code: e.target.value }))
                              }
                              className="w-full px-2 py-1 border rounded text-sm"
                            />
                          ) : (
                            <span className="px-2 py-1 border rounded bg-gray-50 text-sm inline-block min-w-[120px]">
                              {season.code}
                            </span>
                          )}
                        </td>
                        <td className="p-2">
                          {editingId === season.id ? (
                            <input
                              type="text"
                              value={editData.markupSeason || ""}
                              onChange={(e) =>
                                setEditData((prev) => ({
                                  ...prev,
                                  markupSeason: e.target.value,
                                }))
                              }
                              className="w-full px-2 py-1 border rounded text-sm"
                              required
                            />
                          ) : (
                            <span className="px-2 py-1 border rounded bg-gray-50 text-sm inline-block min-w-[120px]">
                              {season.markupSeason || "-"}
                            </span>
                          )}
                        </td>
                        <td className="p-2">
                          {editingId === season.id ? (
                            <select
                              value={editData.status || ""}
                              onChange={(e) =>
                                setEditData((prev) => ({ ...prev, status: e.target.value }))
                              }
                              className="w-full px-2 py-1 border rounded text-sm"
                            >
                              <option value="Aktif">Aktif</option>
                              <option value="Pasif">Pasif</option>
                            </select>
                          ) : (
                            <input
                              type="checkbox"
                              checked={season.status === "Aktif"}
                              disabled
                              className="w-4 h-4"
                            />
                          )}
                        </td>
                        <td className="p-2">
                          {editingId === season.id ? (
                            <input
                              type="checkbox"
                              checked={editData.visibleToCustomer ?? false}
                              onChange={(e) =>
                                setEditData((prev) => ({
                                  ...prev,
                                  visibleToCustomer: e.target.checked,
                                }))
                              }
                              className="w-4 h-4"
                            />
                          ) : (
                            <input
                              type="checkbox"
                              checked={season.visibleToCustomer}
                              disabled
                              className="w-4 h-4"
                            />
                          )}
                        </td>
                        <td className="p-2">
                          {editingId === season.id ? (
                            <div className="flex gap-2">
                              <Button
                                onClick={() => handleSave(season.id)}
                                size="sm"
                                className="bg-blue-600 hover:bg-blue-700"
                              >
                                <Save className="w-4 h-4 mr-1" />
                                Kaydet
                              </Button>
                              <Button
                                onClick={handleCancelEdit}
                                size="sm"
                                variant="outline"
                              >
                                <XCircle className="w-4 h-4 mr-1" />
                                İptal
                              </Button>
                            </div>
                          ) : (
                            <Button
                              onClick={() => handleEdit(season)}
                              size="sm"
                              variant="outline"
                            >
                              Güncelle
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-4 flex justify-between items-center">
              <div className="text-sm text-gray-600">
                Toplam {filteredSeasons.length} kayıt, Sayfa {currentPage} / {totalPages}
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  size="sm"
                  variant="outline"
                >
                  Önceki
                </Button>
                <Button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  size="sm"
                  variant="outline"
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
