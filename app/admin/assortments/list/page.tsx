"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Download, ChevronDown, X, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface Assortment {
  id: string
  code: string
  status: string
  items: {
    sizeUS: string
    quantity: number
  }[]
}

export default function AssortmentListPage() {
  const [assortments, setAssortments] = useState<Assortment[]>([])
  const [filteredAssortments, setFilteredAssortments] = useState<Assortment[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState<string>("all")
  const [searchTerm, setSearchTerm] = useState("")
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [filters, setFilters] = useState({
    code: [] as string[],
    sizeUS: [] as string[],
    quantity: [] as string[],
    status: [] as string[],
  })
  const [openDropdowns, setOpenDropdowns] = useState({
    code: false,
    sizeUS: false,
    quantity: false,
    status: false,
  })
  const dropdownRefs = {
    code: useRef<HTMLDivElement>(null),
    sizeUS: useRef<HTMLDivElement>(null),
    quantity: useRef<HTMLDivElement>(null),
    status: useRef<HTMLDivElement>(null),
  }

  // Her sütun için benzersiz değerleri hesapla
  const getUniqueValues = (field: "code" | "sizeUS" | "quantity" | "status") => {
    const values = new Set<string>()
    assortments.forEach((assortment) => {
      if (field === "code") {
        values.add(assortment.code)
      } else if (field === "status") {
        values.add(assortment.status)
      } else if (field === "sizeUS") {
        assortment.items.forEach((item) => values.add(item.sizeUS))
      } else if (field === "quantity") {
        assortment.items.forEach((item) => values.add(item.quantity.toString()))
      }
    })
    return Array.from(values).sort()
  }

  const uniqueCodes = getUniqueValues("code")
  const uniqueSizes = getUniqueValues("sizeUS")
  const uniqueQuantities = getUniqueValues("quantity")
  const uniqueStatuses = getUniqueValues("status")

  useEffect(() => {
    fetchAssortments()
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
    let filtered = [...assortments]

    // Asorti kodu filtresi
    if (filters.code.length > 0) {
      filtered = filtered.filter((a) =>
        filters.code.some((code) => a.code.toLowerCase().includes(code.toLowerCase()))
      )
    }

    // Statü filtresi
    if (filters.status.length > 0) {
      filtered = filtered.filter((a) =>
        filters.status.includes(a.status)
      )
    }

    // Beden US ve Miktar filtreleri için items'ı filtrele
    if (filters.sizeUS.length > 0 || filters.quantity.length > 0) {
      filtered = filtered.map((a) => {
        let filteredItems = [...a.items]

        // Beden US filtresi
        if (filters.sizeUS.length > 0) {
          filteredItems = filteredItems.filter((item) =>
            filters.sizeUS.includes(item.sizeUS)
          )
        }

        // Miktar filtresi
        if (filters.quantity.length > 0) {
          filteredItems = filteredItems.filter((item) =>
            filters.quantity.includes(item.quantity.toString())
          )
        }

        return { ...a, items: filteredItems }
      }).filter((a) => a.items.length > 0) // Boş items olan asortileri kaldır
    }

    setFilteredAssortments(filtered)
    setCurrentPage(1)
  }, [assortments, filters, searchTerm])

  const fetchAssortments = async () => {
    setLoading(true)
    try {
      const url = filterStatus === "all" 
        ? "/api/assortments" 
        : `/api/assortments?status=${filterStatus}`
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setAssortments(data)
        setFilteredAssortments(data)
      }
    } catch (error) {
      console.error("Asorti listesi yüklenirken hata:", error)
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
    sizeUS: "",
    quantity: "",
    status: "",
  })

  const getFilteredOptions = (field: keyof typeof searchTerms, options: string[]) => {
    const searchTerm = searchTerms[field].toLowerCase()
    if (!searchTerm) return options
    return options.filter((option) => option.toLowerCase().includes(searchTerm))
  }

  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredAssortments.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    // Asortileri düzleştir (her item için ayrı satır)
    const data = filteredAssortments.flatMap((assortment) =>
      assortment.items.length > 0
        ? assortment.items.map((item) => ({
            "Asorti Kodu": assortment.code,
            "Beden US": item.sizeUS,
            "Miktar": item.quantity,
            "Statü": assortment.status,
          }))
        : [
            {
              "Asorti Kodu": assortment.code,
              "Beden US": "-",
              "Miktar": "-",
              "Statü": assortment.status,
            },
          ]
    )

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
      a.download = "asorti-listesi.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Asortiler")
      XLSX.writeFile(wb, "asorti-listesi.xlsx")
    } else if (format === "pdf") {
      const doc = new jsPDF()
      const tableData = data.map((row) => Object.values(row))
      const headers = Object.keys(data[0])
      ;(doc as any).autoTable({
        head: [headers],
        body: tableData,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [59, 130, 246] },
      })
      doc.save("asorti-listesi.pdf")
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Asorti Listele</h1>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Asorti Listesi</CardTitle>
              <CardDescription>
                Mevcut asortilerin listesi
              </CardDescription>
            </div>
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
        </CardHeader>
        <CardContent>
          {/* Export, Sayfa Kayıt Sayısı ve Arama */}
          <div className="mb-4 flex justify-between items-center gap-4">
            <div className="flex gap-2 items-center">
              <Button
                variant="outline"
                onClick={() => handleExport("copy")}
                disabled={loading || assortments.length === 0}
                size="sm"
              >
                Copy
              </Button>
              <Button
                variant="outline"
                onClick={() => handleExport("csv")}
                disabled={loading || assortments.length === 0}
                size="sm"
              >
                CSV
              </Button>
              <Button
                variant="outline"
                onClick={() => handleExport("excel")}
                disabled={loading || assortments.length === 0}
                size="sm"
              >
                Excel
              </Button>
              <Button
                variant="outline"
                onClick={() => handleExport("pdf")}
                disabled={loading || assortments.length === 0}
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
          ) : assortments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              Henüz asorti tanımlanmamış.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Asorti Kodu</th>
                    <th className="text-left p-2">Beden US</th>
                    <th className="text-left p-2">Miktar</th>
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
                      <div className="relative" ref={dropdownRefs.quantity}>
                        <div className="flex items-center">
                          <input
                            type="text"
                            value={searchTerms.quantity}
                            onChange={(e) => {
                              setSearchTerms((prev) => ({ ...prev, quantity: e.target.value }))
                              setOpenDropdowns((prev) => ({ ...prev, quantity: true }))
                            }}
                            onFocus={() => setOpenDropdowns((prev) => ({ ...prev, quantity: true }))}
                            placeholder={filters.quantity.length > 0 ? `${filters.quantity.length} seçili` : "Filtrele..."}
                            className="w-full px-2 py-1 border rounded text-sm pr-8"
                          />
                          <ChevronDown
                            className="absolute right-2 w-4 h-4 text-gray-400 cursor-pointer"
                            onClick={() => toggleDropdown("quantity")}
                          />
                        </div>
                        {openDropdowns.quantity && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {getFilteredOptions("quantity", uniqueQuantities).map((qty) => (
                              <label
                                key={qty}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.quantity.includes(qty)}
                                  onChange={() => handleFilterToggle("quantity", qty)}
                                  className="mr-2 w-4 h-4"
                                />
                                <span>{qty}</span>
                              </label>
                            ))}
                            {getFilteredOptions("quantity", uniqueQuantities).length === 0 && (
                              <div className="px-3 py-2 text-sm text-gray-500">Sonuç bulunamadı</div>
                            )}
                          </div>
                        )}
                        {filters.quantity.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {filters.quantity.map((qty) => (
                              <span
                                key={qty}
                                className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs"
                              >
                                {qty}
                                <button
                                  type="button"
                                  onClick={() => handleFilterToggle("quantity", qty)}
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
                  {(() => {
                    const allItems = filteredAssortments.flatMap((assortment) =>
                      assortment.items.length > 0
                        ? assortment.items.map((item, idx) => ({
                            assortment,
                            item,
                            idx,
                          }))
                        : [
                            {
                              assortment,
                              item: null,
                              idx: 0,
                            },
                          ]
                    )
                    const paginatedItems =
                      pageSize === -1
                        ? allItems
                        : allItems.slice((currentPage - 1) * pageSize, currentPage * pageSize)
                    const totalPages = pageSize === -1 ? 1 : Math.ceil(allItems.length / pageSize)

                    return (
                      <>
                        {paginatedItems.map(({ assortment, item, idx }) => (
                          <tr
                            key={`${assortment.id}-${idx}`}
                            className={`border-b ${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-gray-100`}
                          >
                            <td className="p-2">{assortment.code}</td>
                            <td className="p-2">{item ? item.sizeUS : "-"}</td>
                            <td className="p-2">{item ? item.quantity : "-"}</td>
                            <td className="p-2">{assortment.status}</td>
                          </tr>
                        ))}
                        {allItems.length === 0 && (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-gray-500">
                              Filtre kriterlerine uygun sonuç bulunamadı.
                            </td>
                          </tr>
                        )}
                        {totalPages > 1 && (
                          <tr>
                            <td colSpan={4} className="p-4">
                              <div className="flex justify-between items-center">
                                <div className="text-sm text-gray-600">
                                  Toplam {allItems.length} kayıt, Sayfa {currentPage} / {totalPages}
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
                            </td>
                          </tr>
                        )}
                      </>
                    )
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
