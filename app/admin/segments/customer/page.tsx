"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { MultiSelect } from "@/components/ui/multi-select"
import { Upload, Download, X, CheckCircle, Search, ChevronDown } from "lucide-react"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface Customer {
  id: string
  mainCustomerCode: string
  mainCustomerName: string
  locationCode: string
  locationName: string
  customerCategory: string
  segments: string
  segmentIds: string[]
}

interface Segment {
  id: string
  name: string
  status: string
}

interface PreviewRow {
  row: number
  mainCustomerCode: string
  locationCode: string
  segment: string
  isValid: boolean
  error: string | null
}

export default function CustomerSegmentsPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([])
  const [segments, setSegments] = useState<Segment[]>([])
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  
  // Excel yükleme state'leri
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [showPreview, setShowPreview] = useState(false)
  
  // Segment seçim state'leri (her cari için)
  const [selectedSegments, setSelectedSegments] = useState<Record<string, string[]>>({})
  const [updating, setUpdating] = useState(false)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  
  // Column filters
  const [filterMainCustomerCode, setFilterMainCustomerCode] = useState<string[]>([])
  const [filterMainCustomerName, setFilterMainCustomerName] = useState<string[]>([])
  const [filterLocationCode, setFilterLocationCode] = useState<string[]>([])
  const [filterLocationName, setFilterLocationName] = useState<string[]>([])
  const [filterCustomerCategory, setFilterCustomerCategory] = useState<string[]>([])
  const [filterSegment, setFilterSegment] = useState<string[]>([])

  useEffect(() => {
    loadCustomers()
    loadSegments()
  }, [])

  useEffect(() => {
    applyFilters()
  }, [customers, searchTerm, filterMainCustomerCode, filterMainCustomerName, filterLocationCode, filterLocationName, filterCustomerCategory, filterSegment])

  const loadCustomers = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/customers/segments?pageSize=10000")
      if (response.ok) {
        const data = await response.json()
        setCustomers(data.customers || [])
        // Her cari için mevcut segmentleri selectedSegments'e ekle
        const initialSelected: Record<string, string[]> = {}
        data.customers.forEach((customer: Customer) => {
          initialSelected[customer.id] = customer.segmentIds || []
        })
        setSelectedSegments(initialSelected)
      }
    } catch (error) {
      console.error("Cari listesi yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadSegments = async () => {
    try {
      const response = await fetch("/api/segments?status=Aktif")
      if (response.ok) {
        const data = await response.json()
        setSegments(data || [])
      }
    } catch (error) {
      console.error("Segment listesi yükleme hatası:", error)
    }
  }

  // Unique values for filters
  const uniqueMainCustomerCodes = [...new Set(customers.map(c => c.mainCustomerCode))].sort()
  const uniqueMainCustomerNames = [...new Set(customers.map(c => c.mainCustomerName))].sort()
  const uniqueLocationCodes = [...new Set(customers.map(c => c.locationCode))].sort()
  const uniqueLocationNames = [...new Set(customers.map(c => c.locationName))].sort()
  const uniqueCustomerCategories = [...new Set(customers.map(c => c.customerCategory))].sort()
  const uniqueSegments = [...new Set(customers.map(c => c.segments))].sort()

  const applyFilters = () => {
    let filtered = [...customers]

    if (searchTerm) {
      const search = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (customer) =>
          customer.mainCustomerCode.toLowerCase().includes(search) ||
          customer.mainCustomerName.toLowerCase().includes(search) ||
          customer.locationCode.toLowerCase().includes(search) ||
          customer.locationName.toLowerCase().includes(search) ||
          customer.customerCategory.toLowerCase().includes(search) ||
          customer.segments.toLowerCase().includes(search)
      )
    }

    // Column filters
    if (filterMainCustomerCode.length > 0) {
      filtered = filtered.filter(c => filterMainCustomerCode.includes(c.mainCustomerCode))
    }
    if (filterMainCustomerName.length > 0) {
      filtered = filtered.filter(c => filterMainCustomerName.includes(c.mainCustomerName))
    }
    if (filterLocationCode.length > 0) {
      filtered = filtered.filter(c => filterLocationCode.includes(c.locationCode))
    }
    if (filterLocationName.length > 0) {
      filtered = filtered.filter(c => filterLocationName.includes(c.locationName))
    }
    if (filterCustomerCategory.length > 0) {
      filtered = filtered.filter(c => filterCustomerCategory.includes(c.customerCategory))
    }
    if (filterSegment.length > 0) {
      filtered = filtered.filter(c => filterSegment.includes(c.segments))
    }

    setFilteredCustomers(filtered)
    setCurrentPage(1)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      // Önceki dosya verilerini tamamen temizle
      setFile(e.target.files[0])
      setPreview([])
      setShowPreview(false)
      setValidating(false)
      setUploading(false)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setPreview([])
    setShowPreview(false)
    const fileInput = document.getElementById("file-upload") as HTMLInputElement
    if (fileInput) {
      fileInput.value = ""
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch("/api/customers/segments/template")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "cari-segment-sablonu.xlsx"
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert("Şablon indirilirken bir hata oluştu")
      }
    } catch (error) {
      alert("Şablon indirilirken bir hata oluştu")
    }
  }

  const handleValidate = async () => {
    if (!file) return

    setValidating(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch("/api/customers/segments/validate", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setPreview(data.preview || [])
        setShowPreview(true)
      } else {
        alert("Validasyon sırasında bir hata oluştu")
      }
    } catch (error) {
      alert("Validasyon sırasında bir hata oluştu")
    } finally {
      setValidating(false)
    }
  }

  const handleUpload = async () => {
    if (!file) {
      alert("Lütfen önce bir dosya seçin")
      return
    }

    // Preview yoksa veya boşsa önce validation yapılmalı
    if (!showPreview || preview.length === 0) {
      alert("Lütfen önce 'Önizleme' butonuna tıklayarak dosyayı doğrulayın")
      return
    }

    // Geçerli satır yoksa uyarı ver
    const validRows = preview.filter((row) => row.isValid)
    if (validRows.length === 0) {
      alert("Yüklenecek geçerli satır bulunamadı. Lütfen dosyanızı kontrol edin.")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)

      const response = await fetch("/api/customers/segments/bulk", {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        if (data.errors && data.errors.length > 0) {
          alert(`Bazı satırlar hatalı. ${data.results?.length || 0} cari segmenti başarıyla güncellendi.`)
        } else {
          alert("Toplu cari segment girişi başarıyla tamamlandı!")
        }
        loadCustomers()
        handleRemoveFile()
      } else {
        const error = await response.json()
        alert(`Hata: ${error.error || "Dosya yüklenirken bir hata oluştu"}`)
      }
    } catch (error) {
      alert("Dosya yüklenirken bir hata oluştu")
    } finally {
      setUploading(false)
    }
  }

  const handleCancel = () => {
    handleRemoveFile()
  }

  const handleSegmentToggle = (customerId: string, segmentId: string) => {
    setSelectedSegments((prev) => {
      const current = prev[customerId] || []
      if (current.includes(segmentId)) {
        return {
          ...prev,
          [customerId]: current.filter((id) => id !== segmentId),
        }
      } else {
        return {
          ...prev,
          [customerId]: [...current, segmentId],
        }
      }
    })
  }

  const handleUpdate = async () => {
    setUpdating(true)
    try {
      const updates = Object.entries(selectedSegments).map(([customerId, segmentIds]) => ({
        customerId,
        segmentIds,
      }))

      // Her cari için güncelleme yap
      for (const update of updates) {
        const response = await fetch("/api/customers/segments", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(update),
        })

        if (!response.ok) {
          const error = await response.json()
          alert(`Hata: ${error.error || "Segment güncellenirken bir hata oluştu"}`)
          return
        }
      }

      alert("Segmentler başarıyla güncellendi!")
      loadCustomers()
    } catch (error) {
      alert("Segment güncellenirken bir hata oluştu")
    } finally {
      setUpdating(false)
    }
  }

  const handleExportAll = async () => {
    try {
      const response = await fetch("/api/customers/segments/export")
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `cari-segment-listesi-${new Date().toISOString().split("T")[0]}.xlsx`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert("Export sırasında bir hata oluştu")
      }
    } catch (error) {
      alert("Export sırasında bir hata oluştu")
    }
  }

  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredCustomers.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = filteredCustomers.map((customer) => ({
      "Ana Cari Kodu": customer.mainCustomerCode,
      "Ana Cari Adı": customer.mainCustomerName,
      "Lokasyon Kodu": customer.locationCode,
      "Lokasyon (Alt Bayi)": customer.locationName,
      "Müşteri Kategori": customer.customerCategory,
      "Segment": customer.segments,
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
      a.download = "cari-segment-listesi.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Cari Segment")
      XLSX.writeFile(wb, "cari-segment-listesi.xlsx")
    } else if (format === "pdf") {
      const doc = new jsPDF()
      ;(doc as any).autoTable({
        head: [Object.keys(data[0])],
        body: data.map((row) => Object.values(row)),
      })
      doc.save("cari-segment-listesi.pdf")
    }
  }

  const validCount = preview.filter((p) => p.isValid).length
  const invalidCount = preview.filter((p) => !p.isValid).length

  const paginatedCustomers =
    pageSize === -1
      ? filteredCustomers
      : filteredCustomers.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const totalPages = pageSize === -1 ? 1 : Math.ceil(filteredCustomers.length / pageSize)

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Cari Segment Tanımlama</h1>

      {/* Excel Yükleme Bölümü */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Dosya Aktar</CardTitle>
          <CardDescription>Şablon föy formatı kullanılarak toplu cari segment tanımlaması yapın</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4">
              <label
                htmlFor="file-upload"
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
              >
                <Upload className="w-4 h-4" />
                Dosya Seç
              </label>
              <input
                id="file-upload"
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
              {file && (
                <>
                  <span className="text-sm text-gray-600">{file.name}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRemoveFile}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <X className="w-4 h-4 mr-1" />
                    Sil
                  </Button>
                </>
              )}
            </div>
            <button
              onClick={handleDownloadTemplate}
              className="text-sm text-blue-600 hover:text-blue-800 underline text-left flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Şablon için tıklayınız.
            </button>
          </div>

          {file && (
            <div className="flex gap-3">
              <Button onClick={handleValidate} disabled={validating}>
                {validating ? "Önizleme yükleniyor..." : "Önizleme Göster"}
              </Button>
              {showPreview && (
                <>
                  <Button
                    onClick={handleUpload}
                    disabled={uploading || validCount === 0}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {uploading ? "Kaydediliyor..." : `Tamam (${validCount} geçerli)`}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleCancel}>
                    <X className="w-4 h-4 mr-2" />
                    Vazgeç
                  </Button>
                </>
              )}
            </div>
          )}

          {showPreview && preview.length > 0 && (
            <div className="mt-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold">Önizleme</h3>
                <div className="flex gap-4 text-sm">
                  <span className="text-green-600 font-medium">Geçerli: {validCount}</span>
                  <span className="text-red-600 font-medium">Hatalı: {invalidCount}</span>
                </div>
              </div>
              <div className="overflow-x-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left p-2 border-b">Satır</th>
                      <th className="text-left p-2 border-b">Ana Cari Kodu</th>
                      <th className="text-left p-2 border-b">Lokasyon Kodu</th>
                      <th className="text-left p-2 border-b">Segment</th>
                      <th className="text-left p-2 border-b">Durum</th>
                      <th className="text-left p-2 border-b">Hata</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, index) => (
                      <tr
                        key={index}
                        className={`border-b ${
                          row.isValid ? "bg-green-50 hover:bg-green-100" : "bg-red-50 hover:bg-red-100"
                        }`}
                      >
                        <td className="p-2">{row.row}</td>
                        <td className="p-2">{row.mainCustomerCode}</td>
                        <td className="p-2">{row.locationCode}</td>
                        <td className="p-2">{row.segment}</td>
                        <td className="p-2">
                          {row.isValid ? (
                            <span className="text-green-600 font-medium">✓ Geçerli</span>
                          ) : (
                            <span className="text-red-600 font-medium">✗ Hatalı</span>
                          )}
                        </td>
                        <td className="p-2 text-red-600">{row.error || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filtreler ve Export */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex justify-between items-center gap-4">
            <div className="flex gap-2 items-center">
              <Button onClick={() => handleExport("copy")} variant="outline" size="sm">
                Copy
              </Button>
              <Button onClick={() => handleExport("csv")} variant="outline" size="sm">
                CSV
              </Button>
              <Button onClick={() => handleExport("excel")} variant="outline" size="sm">
                Excel
              </Button>
              <Button onClick={() => handleExport("pdf")} variant="outline" size="sm">
                PDF
              </Button>
              <div className="flex items-center gap-2 ml-4">
                <label className="text-sm text-gray-600">Sayfada</label>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(parseInt(e.target.value))
                    setCurrentPage(1)
                  }}
                  className="px-2 py-1 border rounded text-sm"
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
            <div className="flex gap-2 items-center">
              <Button onClick={handleExportAll} className="bg-blue-600 hover:bg-blue-700">
                <Download className="w-4 h-4 mr-2" />
                Carileri Excel'e Aktar
              </Button>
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
          </div>
        </CardContent>
      </Card>

      {/* Ana Tablo */}
      {loading ? (
        <Card>
          <CardContent className="py-8">
            <div className="text-center">Yükleniyor...</div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Cari Segment Listesi</CardTitle>
              <CardDescription>Toplam {filteredCustomers.length} kayıt</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse min-w-full">
                  <thead>
                    <tr className="border-b bg-gray-100">
                      <th className="text-left p-2 font-semibold">Ana Cari Kodu</th>
                      <th className="text-left p-2 font-semibold">Ana Cari Adı</th>
                      <th className="text-left p-2 font-semibold">Lokasyon Kodu</th>
                      <th className="text-left p-2 font-semibold">Lokasyon (Alt Bayi)</th>
                      <th className="text-left p-2 font-semibold">Müşteri Kategori</th>
                      <th className="text-left p-2 font-semibold">Segment</th>
                      <th className="text-left p-2 font-semibold">Düzenlenen Segment</th>
                    </tr>
                    <tr className="border-b bg-gray-50">
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueMainCustomerCodes}
                          selected={filterMainCustomerCode}
                          onChange={setFilterMainCustomerCode}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueMainCustomerNames}
                          selected={filterMainCustomerName}
                          onChange={setFilterMainCustomerName}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueLocationCodes}
                          selected={filterLocationCode}
                          onChange={setFilterLocationCode}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueLocationNames}
                          selected={filterLocationName}
                          onChange={setFilterLocationName}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueCustomerCategories}
                          selected={filterCustomerCategory}
                          onChange={setFilterCustomerCategory}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueSegments}
                          selected={filterSegment}
                          onChange={setFilterSegment}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center p-8 text-gray-500">
                          Kayıt bulunamadı
                        </td>
                      </tr>
                    ) : (
                      paginatedCustomers.map((customer) => (
                        <tr key={customer.id} className="border-b hover:bg-gray-50">
                          <td className="p-2 text-sm">{customer.mainCustomerCode}</td>
                          <td className="p-2 text-sm">{customer.mainCustomerName}</td>
                          <td className="p-2 text-sm">{customer.locationCode}</td>
                          <td className="p-2 text-sm">{customer.locationName}</td>
                          <td className="p-2 text-sm">{customer.customerCategory}</td>
                          <td className="p-2 text-sm">{customer.segments}</td>
                          <td className="p-2">
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setOpenDropdownId(openDropdownId === customer.id ? null : customer.id)}
                                className="w-48 flex items-center justify-between border rounded-md px-3 py-2 text-sm bg-white hover:bg-gray-50"
                              >
                                <div className="flex flex-wrap gap-1 flex-1 text-left">
                                  {(selectedSegments[customer.id] || []).length === 0 ? (
                                    <span className="text-gray-500">Segment seçin</span>
                                  ) : (
                                    <span className="text-gray-700">
                                      {(selectedSegments[customer.id] || []).length} segment seçildi
                                    </span>
                                  )}
                                </div>
                                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${openDropdownId === customer.id ? "rotate-180" : ""}`} />
                              </button>
                              
                              {openDropdownId === customer.id && (
                                <div className="absolute z-50 w-48 mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-auto">
                                  {segments.map((segment) => (
                                    <label
                                      key={segment.id}
                                      className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={(selectedSegments[customer.id] || []).includes(segment.id)}
                                        onChange={() => handleSegmentToggle(customer.id, segment.id)}
                                        className="w-4 h-4 text-blue-600 rounded mr-2"
                                      />
                                      <span className="text-sm">{segment.name}</span>
                                    </label>
                                  ))}
                                </div>
                              )}
                              
                              {/* Seçilen segmentler tag olarak */}
                              {(selectedSegments[customer.id] || []).length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {(selectedSegments[customer.id] || []).map((segId) => {
                                    const seg = segments.find(s => s.id === segId)
                                    return seg ? (
                                      <span
                                        key={segId}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                                      >
                                        {seg.name}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            handleSegmentToggle(customer.id, segId)
                                          }}
                                          className="hover:text-blue-600"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                    ) : null
                                  })}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex justify-between items-center">
                  <div className="text-sm text-gray-600">
                    Sayfa {currentPage} / {totalPages}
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

          {/* Güncelle Butonu */}
          <div className="mt-6 flex justify-end">
            <Button
              onClick={handleUpdate}
              disabled={updating}
              className="bg-blue-600 hover:bg-blue-700"
              size="lg"
            >
              {updating ? "Güncelleniyor..." : "Güncelle"}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
