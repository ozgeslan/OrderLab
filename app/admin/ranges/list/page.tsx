"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Download, ChevronDown, X, Search } from "lucide-react"
import { Input } from "@/components/ui/input"

interface Range {
  id: string
  name: string
  description: string | null
  status: string
  items: {
    sizeUS: string
  }[]
}

export default function RangeListPage() {
  const [ranges, setRanges] = useState<Range[]>([])
  const [filteredRanges, setFilteredRanges] = useState<Range[]>([])
  const [filterStatus, setFilterStatus] = useState("all")
  const [loading, setLoading] = useState(false)
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState("")
  const [filters, setFilters] = useState({
    code: [] as string[],
    description: [] as string[],
    sizeUS: [] as string[],
    status: [] as string[],
  })
  const [openDropdowns, setOpenDropdowns] = useState({
    code: false,
    description: false,
    sizeUS: false,
    status: false,
  })
  const dropdownRefs = {
    code: useRef<HTMLDivElement>(null),
    description: useRef<HTMLDivElement>(null),
    sizeUS: useRef<HTMLDivElement>(null),
    status: useRef<HTMLDivElement>(null),
  }

  // Her sütun için benzersiz değerleri hesapla
  const getUniqueValues = (field: "code" | "description" | "sizeUS" | "status") => {
    const values = new Set<string>()
    ranges.forEach((range) => {
      if (field === "code") {
        values.add(range.name) // name alanı aralık kodu olarak kullanılıyor
      } else if (field === "description") {
        // Boş değerleri de ekle
        if (range.description) {
          values.add(range.description)
        } else {
          values.add("-") // Boş açıklamalar için "-" ekle
        }
      } else if (field === "status") {
        values.add(range.status)
      } else if (field === "sizeUS") {
        if (range.items.length > 0) {
          range.items.forEach((item) => values.add(item.sizeUS))
        } else {
          values.add("-") // Boş bedenler için "-" ekle
        }
      }
    })
    return Array.from(values).sort()
  }

  const uniqueCodes = getUniqueValues("code")
  const uniqueDescriptions = getUniqueValues("description")
  const uniqueSizes = getUniqueValues("sizeUS")
  const uniqueStatuses = getUniqueValues("status")

  useEffect(() => {
    loadRanges()
  }, [filterStatus])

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

  // Filtreleme işlemi
  useEffect(() => {
    let filtered = [...ranges]

    // Aralık kodu filtresi (name alanı aralık kodu olarak kullanılıyor)
    if (filters.code.length > 0) {
      filtered = filtered.filter((r) =>
        filters.code.some((code) => r.name.toLowerCase().includes(code.toLowerCase()))
      )
    }

    // Aralık açıklaması filtresi
    if (filters.description.length > 0) {
      filtered = filtered.filter((r) =>
        filters.description.some((desc) => {
          if (desc === "-") {
            // Boş açıklamalar için
            return !r.description || r.description.trim() === ""
          }
          return r.description?.toLowerCase().includes(desc.toLowerCase())
        })
      )
    }

    // Statü filtresi
    if (filters.status.length > 0) {
      filtered = filtered.filter((r) =>
        filters.status.includes(r.status)
      )
    }

    // Beden US filtresi için items'ı filtrele
    if (filters.sizeUS.length > 0) {
      filtered = filtered.map((r) => {
        // Eğer "-" (boş beden) seçildiyse ve bu aralığın item'ı yoksa, göster
        if (filters.sizeUS.includes("-") && r.items.length === 0) {
          return { ...r, items: [] } // Boş items ile göster
        }
        
        // Normal beden filtreleme
        const filteredItems = r.items.filter((item) =>
          filters.sizeUS.includes(item.sizeUS)
        )
        return { ...r, items: filteredItems }
      }).filter((r) => {
        // Eğer "-" seçildiyse ve items boşsa, göster
        if (filters.sizeUS.includes("-") && r.items.length === 0) {
          return true
        }
        // Diğer durumlarda sadece items'ı olanları göster
        return r.items.length > 0
      })
    }

    setFilteredRanges(filtered)
    // Filtre değiştiğinde sayfayı sıfırla
    setCurrentPage(1)
  }, [ranges, filters, filterStatus])

  const loadRanges = async () => {
    setLoading(true)
    try {
      const url = filterStatus === "all" ? "/api/ranges" : `/api/ranges?status=${filterStatus}`
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setRanges(data)
        setFilteredRanges(data)
      }
    } catch (error) {
      console.error("Aralık yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleFilterToggle = (field: keyof typeof filters, value: string) => {
    setFilters((prev) => {
      const currentValues = prev[field] as string[]
      if (currentValues.includes(value)) {
        return { ...prev, [field]: currentValues.filter((v) => v !== value) }
      } else {
        return { ...prev, [field]: [...currentValues, value] }
      }
    })
  }

  const toggleDropdown = (field: keyof typeof openDropdowns) => {
    setOpenDropdowns((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  const [searchTerms, setSearchTerms] = useState({
    code: "",
    description: "",
    sizeUS: "",
    status: "",
  })

  const getFilteredOptions = (field: keyof typeof searchTerms, options: string[]) => {
    const searchTerm = searchTerms[field].toLowerCase()
    if (!searchTerm) return options
    return options.filter((option) => option.toLowerCase().includes(searchTerm))
  }

  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    try {
      const response = await fetch(`/api/ranges/export?status=${filterStatus}&format=${format}`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        const extensions = { copy: "txt", csv: "csv", excel: "xlsx", pdf: "xlsx" }
        a.download = `aralik-listesi.${extensions[format]}`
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

  // Önce tüm aralıkları item'lara dönüştür (flatMap)
  const allItems = filteredRanges.flatMap((range) =>
    range.items.length > 0
      ? range.items.map((item) => ({ range, item }))
      : [{ range, item: null }]
  )

  // Sayfalama için item listesini al
  const paginatedItems = pageSize === -1 
    ? allItems 
    : allItems.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  
  const totalItems = allItems.length
  const totalPages = pageSize === -1 ? 1 : Math.ceil(totalItems / pageSize)

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Aralık Listeleme</h1>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Aralık Listesi</CardTitle>
              <CardDescription>
                Mevcut aralıkların listesi (düzenleme yapılamaz)
              </CardDescription>
            </div>
            <div className="flex gap-3 items-center">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border rounded-md"
              >
                <option value="all">Tümü</option>
                <option value="Aktif">Aktif</option>
                <option value="Pasif">Pasif</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Yükleniyor...</div>
          ) : (
            <>
              {/* Export, Sayfa Kayıt Sayısı ve Arama */}
              <div className="mb-4 flex justify-between items-center gap-4">
                <div className="flex gap-2 items-center">
                  <Button
                    onClick={() => handleExport("copy")}
                    disabled={filteredRanges.length === 0}
                    variant="outline"
                    size="sm"
                  >
                    Copy
                  </Button>
                  <Button
                    onClick={() => handleExport("csv")}
                    disabled={filteredRanges.length === 0}
                    variant="outline"
                    size="sm"
                  >
                    CSV
                  </Button>
                  <Button
                    onClick={() => handleExport("excel")}
                    disabled={filteredRanges.length === 0}
                    variant="outline"
                    size="sm"
                  >
                    Excel
                  </Button>
                  <Button
                    onClick={() => handleExport("pdf")}
                    disabled={filteredRanges.length === 0}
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
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Aralık Kodu</th>
                    <th className="text-left p-2">Aralık Açıklaması</th>
                    <th className="text-left p-2">Beden US</th>
                    <th className="text-left p-2">Statü</th>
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
                            {getFilteredOptions("code", uniqueCodes).map((code) => (
                              <label
                                key={code}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.code.includes(code)}
                                  onChange={() => handleFilterToggle("code", code)}
                                  className="mr-2 w-4 h-4"
                                />
                                <span>{code}</span>
                              </label>
                            ))}
                            {getFilteredOptions("code", uniqueCodes).length === 0 && (
                              <div className="px-3 py-2 text-sm text-gray-500">Sonuç bulunamadı</div>
                            )}
                          </div>
                        )}
                        {filters.code.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {filters.code.map((code) => (
                              <span
                                key={code}
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                              >
                                {code}
                                <button
                                  type="button"
                                  onClick={() => handleFilterToggle("code", code)}
                                  className="hover:text-blue-900"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="relative" ref={dropdownRefs.description}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={searchTerms.description}
                            onChange={(e) => {
                              setSearchTerms((prev) => ({ ...prev, description: e.target.value }))
                              setOpenDropdowns((prev) => ({ ...prev, description: true }))
                            }}
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, description: true }))}
                            placeholder={filters.description.length > 0 ? `${filters.description.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("description")}
                          />
                        </div>
                        {openDropdowns.description && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {getFilteredOptions("description", uniqueDescriptions).map((desc) => (
                              <label
                                key={desc}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.description.includes(desc)}
                                  onChange={() => handleFilterToggle("description", desc)}
                                  className="mr-2 w-4 h-4"
                                />
                                <span>{desc}</span>
                              </label>
                            ))}
                            {getFilteredOptions("description", uniqueDescriptions).length === 0 && (
                              <div className="px-3 py-2 text-sm text-gray-500">Sonuç bulunamadı</div>
                            )}
                          </div>
                        )}
                        {filters.description.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {filters.description.map((desc) => (
                              <span
                                key={desc}
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                              >
                                {desc}
                                <button
                                  type="button"
                                  onClick={() => handleFilterToggle("description", desc)}
                                  className="hover:text-blue-900"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="relative" ref={dropdownRefs.sizeUS}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={searchTerms.sizeUS}
                            onChange={(e) => {
                              setSearchTerms((prev) => ({ ...prev, sizeUS: e.target.value }))
                              setOpenDropdowns((prev) => ({ ...prev, sizeUS: true }))
                            }}
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, sizeUS: true }))}
                            placeholder={filters.sizeUS.length > 0 ? `${filters.sizeUS.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("sizeUS")}
                          />
                        </div>
                        {openDropdowns.sizeUS && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {getFilteredOptions("sizeUS", uniqueSizes).map((size) => (
                              <label
                                key={size}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.sizeUS.includes(size)}
                                  onChange={() => handleFilterToggle("sizeUS", size)}
                                  className="mr-2 w-4 h-4"
                                />
                                <span>{size}</span>
                              </label>
                            ))}
                            {getFilteredOptions("sizeUS", uniqueSizes).length === 0 && (
                              <div className="px-3 py-2 text-sm text-gray-500">Sonuç bulunamadı</div>
                            )}
                          </div>
                        )}
                        {filters.sizeUS.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {filters.sizeUS.map((size) => (
                              <span
                                key={size}
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                              >
                                {size}
                                <button
                                  type="button"
                                  onClick={() => handleFilterToggle("sizeUS", size)}
                                  className="hover:text-blue-900"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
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
                            {getFilteredOptions("status", uniqueStatuses).map((status) => (
                              <label
                                key={status}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.status.includes(status)}
                                  onChange={() => handleFilterToggle("status", status)}
                                  className="mr-2 w-4 h-4"
                                />
                                <span>{status}</span>
                              </label>
                            ))}
                            {getFilteredOptions("status", uniqueStatuses).length === 0 && (
                              <div className="px-3 py-2 text-sm text-gray-500">Sonuç bulunamadı</div>
                            )}
                          </div>
                        )}
                        {filters.status.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {filters.status.map((status) => (
                              <span
                                key={status}
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                              >
                                {status}
                                <button
                                  type="button"
                                  onClick={() => handleFilterToggle("status", status)}
                                  className="hover:text-blue-900"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                </thead>
                <tbody>
                  {paginatedItems.map(({ range, item }, idx) => (
                    <tr 
                      key={`${range.id}-${item ? item.sizeUS : 'no-item'}-${idx}`} 
                      className={`border-b ${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100`}
                    >
                      <td className="p-2">{range.name}</td>
                      <td className="p-2">{range.description || "-"}</td>
                      <td className="p-2">{item ? item.sizeUS : "-"}</td>
                      <td className="p-2">{range.status}</td>
                    </tr>
                  ))}
                  {paginatedItems.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-gray-500">
                        Filtre kriterlerine uygun sonuç bulunamadı.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>
              {pageSize !== -1 && (
                <div className="mt-4 flex items-center justify-end gap-2">
                  <span className="text-sm text-gray-600">
                    {totalItems > 0 
                      ? `${(currentPage - 1) * pageSize + 1}-${Math.min(currentPage * pageSize, totalItems)} / ${totalItems} kayıt`
                      : "0 kayıt"}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      Önceki
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage >= totalPages}
                    >
                      Sonraki
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
