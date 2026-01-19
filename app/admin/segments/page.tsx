"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Save, X, Edit, Trash2, Search } from "lucide-react"
import { MultiSelect } from "@/components/ui/multi-select"
import { useRouter } from "next/navigation"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface Segment {
  id: string
  name: string
  description: string | null
  status: string
}

export default function SegmentsPage() {
  const router = useRouter()
  const [segments, setSegments] = useState<Segment[]>([])
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [status, setStatus] = useState("Aktif")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState("")
  
  // Column filters
  const [filterName, setFilterName] = useState<string[]>([])
  const [filterDescription, setFilterDescription] = useState<string[]>([])
  const [filterStatusColumn, setFilterStatusColumn] = useState<string[]>([])

  useEffect(() => {
    loadSegments()
  }, [filterStatus])

  const loadSegments = async () => {
    try {
      const url = filterStatus === "all" ? "/api/segments" : `/api/segments?status=${filterStatus}`
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setSegments(data)
      }
    } catch (error) {
      console.error("Segment yükleme hatası:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    // Validasyonlar
    if (!name.trim()) {
      setError("Segment adı zorunludur")
      return
    }

    const trimmedName = name.trim()
    if (trimmedName.length > 10) {
      setError("Segment adı en fazla 10 karakter olabilir")
      return
    }

    if (description.length > 100) {
      setError("Segment açıklaması en fazla 100 karakter olabilir")
      return
    }

    setLoading(true)
    try {
      if (editingId) {
        // Güncelleme
        const response = await fetch(`/api/segments/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            description: description.trim() || null,
            status,
          }),
        })

        if (response.ok) {
          loadSegments()
          resetForm()
          setSuccessMessage("Segment başarıyla güncellendi!")
          setTimeout(() => setSuccessMessage(""), 5000)
        } else {
          const data = await response.json()
          setError(data.error || "Segment güncellenirken bir hata oluştu")
        }
      } else {
        // Yeni oluşturma
        const response = await fetch("/api/segments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            description: description.trim() || null,
            status,
          }),
        })

        if (response.ok) {
          loadSegments()
          resetForm()
          setSuccessMessage("Başarıyla Kaydedildi")
          setTimeout(() => setSuccessMessage(""), 5000)
        } else {
          const data = await response.json()
          setError(data.error || "Segment oluşturulurken bir hata oluştu")
        }
      }
    } catch (error) {
      setError("Segment kaydedilirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = (segment: Segment) => {
    setName(segment.name)
    setDescription(segment.description || "")
    setStatus(segment.status)
    setEditingId(segment.id)
    setError("")
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Bu segmenti silmek istediğinizden emin misiniz?")) {
      return
    }

    try {
      const response = await fetch(`/api/segments/${id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        loadSegments()
      } else {
        alert("Segment silinirken bir hata oluştu")
      }
    } catch (error) {
      alert("Segment silinirken bir hata oluştu")
    }
  }

  const resetForm = () => {
    setName("")
    setDescription("")
    setStatus("Aktif")
    setEditingId(null)
    setError("")
  }

  // Unique values for filters
  const uniqueNames = [...new Set(segments.map(s => s.name))].sort()
  const uniqueDescriptions = [...new Set(segments.map(s => s.description || "").filter(Boolean))].sort()
  const uniqueStatuses = [...new Set(segments.map(s => s.status))].sort()

  // Filtreleme ve arama
  const filteredSegments = segments.filter((segment) => {
    const matchesSearch =
      !searchTerm ||
      segment.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (segment.description && segment.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
      segment.status.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesName = filterName.length === 0 || filterName.includes(segment.name)
    const matchesDescription = filterDescription.length === 0 || 
      (segment.description && filterDescription.includes(segment.description)) ||
      (!segment.description && filterDescription.includes(""))
    const matchesStatus = filterStatusColumn.length === 0 || filterStatusColumn.includes(segment.status)
    
    return matchesSearch && matchesName && matchesDescription && matchesStatus
  })

  // Sayfalama
  const totalPages = Math.ceil(filteredSegments.length / pageSize)
  const indexOfFirstSegment = (currentPage - 1) * pageSize
  const indexOfLastSegment = indexOfFirstSegment + pageSize
  const currentSegments = filteredSegments.slice(indexOfFirstSegment, indexOfLastSegment)

  // Export functions
  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredSegments.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = filteredSegments.map((segment) => ({
      "Segment Adı": segment.name,
      "Açıklama": segment.description || "",
      "Statü": segment.status,
    }))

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
      a.download = "segmentler.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Segmentler")
      XLSX.writeFile(wb, "segmentler.xlsx")
    } else if (format === "pdf") {
      const doc = new jsPDF()
      const tableData = filteredSegments.map((segment) => [
        segment.name,
        segment.description || "",
        segment.status,
      ])
      const headers = ["Segment Adı", "Açıklama", "Statü"]
      ;(doc as any).autoTable({
        head: [headers],
        body: tableData,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [59, 130, 246] },
      })
      doc.save("segmentler.pdf")
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Segment Tanımlama</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{editingId ? "Segment Güncelle" : "Yeni Segment Oluştur"}</CardTitle>
          <CardDescription>
            Segment adı maksimum 10 karakter, açıklama maksimum 100 karakter olabilir.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Segment Adı <span className="text-red-500">*</span>
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Maksimum 10 karakter"
                  maxLength={10}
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
                Segment Açıklaması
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

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm">
                {successMessage}
              </div>
            )}

            <div className="flex gap-3">
              <Button type="submit" disabled={loading}>
                <Save className="w-4 h-4 mr-2" />
                {loading ? "Kaydediliyor..." : editingId ? "Güncelle" : "Segment Oluştur"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  <X className="w-4 h-4 mr-2" />
                  Vazgeç
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Segment Listesi</CardTitle>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value)
                setCurrentPage(1)
              }}
              className="px-3 py-2 border rounded-md"
            >
              <option value="all">Tümü</option>
              <option value="Aktif">Aktif</option>
              <option value="Pasif">Pasif</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {/* Export, Sayfa Kayıt Sayısı ve Arama */}
          <div className="mb-4 flex justify-between items-center gap-4">
            <div className="flex gap-2 items-center">
              <Button variant="outline" onClick={() => handleExport("copy")} size="sm" disabled={filteredSegments.length === 0}>
                Copy
              </Button>
              <Button variant="outline" onClick={() => handleExport("csv")} size="sm" disabled={filteredSegments.length === 0}>
                CSV
              </Button>
              <Button variant="outline" onClick={() => handleExport("excel")} size="sm" disabled={filteredSegments.length === 0}>
                Excel
              </Button>
              <Button variant="outline" onClick={() => handleExport("pdf")} size="sm" disabled={filteredSegments.length === 0}>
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
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setCurrentPage(1)
                }}
                className="w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Segment Adı</th>
                  <th className="text-left p-2">Açıklama</th>
                  <th className="text-left p-2">Statü</th>
                  <th className="text-left p-2">İşlemler</th>
                </tr>
                <tr className="border-b bg-gray-50">
                  <th className="text-left p-2">
                    <MultiSelect
                      options={uniqueNames}
                      selected={filterName}
                      onChange={setFilterName}
                      placeholder="Filtrele..."
                      className="w-full"
                    />
                  </th>
                  <th className="text-left p-2">
                    <MultiSelect
                      options={uniqueDescriptions}
                      selected={filterDescription}
                      onChange={setFilterDescription}
                      placeholder="Filtrele..."
                      className="w-full"
                    />
                  </th>
                    <th className="text-left p-2">
                      <MultiSelect
                        options={uniqueStatuses}
                        selected={filterStatusColumn}
                        onChange={setFilterStatusColumn}
                        placeholder="Filtrele..."
                        className="w-full"
                      />
                    </th>
                  <th className="text-left p-2"></th>
                </tr>
              </thead>
              <tbody>
                {currentSegments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-gray-500">
                      {searchTerm || filterName.length > 0 || filterDescription.length > 0 || filterStatusColumn.length > 0
                        ? "Filtre kriterlerine uygun segment bulunamadı"
                        : "Henüz segment tanımlanmamış"}
                    </td>
                  </tr>
                ) : (
                  currentSegments.map((segment) => (
                    <tr key={segment.id} className="border-b hover:bg-gray-50">
                      <td className="p-2">{segment.name}</td>
                      <td className="p-2">{segment.description || "-"}</td>
                      <td className="p-2">{segment.status}</td>
                      <td className="p-2">
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(segment)}
                          >
                            <Edit className="w-4 h-4 mr-1" />
                            Güncelle
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDelete(segment.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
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
            <div className="mt-4 flex justify-between items-center">
              <div className="text-sm text-gray-600">
                {indexOfFirstSegment + 1}-{Math.min(indexOfLastSegment, filteredSegments.length)} / {filteredSegments.length} kayıt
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
                {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                  let pageNum
                  if (totalPages <= 7) {
                    pageNum = i + 1
                  } else if (currentPage <= 4) {
                    pageNum = i + 1
                  } else if (currentPage >= totalPages - 3) {
                    pageNum = totalPages - 6 + i
                  } else {
                    pageNum = currentPage - 3 + i
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={currentPage === pageNum ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCurrentPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  )
                })}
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
