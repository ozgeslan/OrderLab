"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Download, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useSession } from "next-auth/react"
import { MultiSelect } from "@/components/ui/multi-select"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface ProductRange {
  id: string
  product: {
    code: string
    name: string
  }
  range: {
    name: string
  }
  season: {
    code: string
    name: string
  }
}

export default function ProductRangeListPage() {
  const { data: session } = useSession()
  const [productRanges, setProductRanges] = useState<ProductRange[]>([])
  const [loading, setLoading] = useState(false)
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState("")
  
  // MultiSelect filters
  const [selectedProductCodes, setSelectedProductCodes] = useState<string[]>([])
  const [selectedProductNames, setSelectedProductNames] = useState<string[]>([])
  const [selectedRangeNames, setSelectedRangeNames] = useState<string[]>([])

  useEffect(() => {
    if (session?.seasonId) {
      loadProductRanges()
    } else {
      setProductRanges([])
    }
  }, [session?.seasonId])

  const loadProductRanges = async () => {
    if (!session?.seasonId) return

    setLoading(true)
    try {
      const response = await fetch(`/api/product-ranges?seasonId=${session.seasonId}`)
      if (response.ok) {
        const data = await response.json()
        setProductRanges(data)
      }
    } catch (error) {
      console.error("Ürün-Aralık dağılım yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  // Unique values for filters
  const uniqueProductCodes = [...new Set(productRanges.map((pr) => pr.product.code))].sort()
  const uniqueProductNames = [...new Set(productRanges.map((pr) => pr.product.name))].sort()
  const uniqueRangeNames = [...new Set(productRanges.map((pr) => pr.range.name))].sort()

  // Filtreleme ve arama
  const filteredProductRanges = productRanges.filter((pr) => {
    const matchesSearch =
      !searchTerm ||
      pr.product.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pr.product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pr.range.name.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesProductCode = 
      selectedProductCodes.length === 0 || selectedProductCodes.includes(pr.product.code)
    
    const matchesProductName = 
      selectedProductNames.length === 0 || selectedProductNames.includes(pr.product.name)
    
    const matchesRangeName = 
      selectedRangeNames.length === 0 || selectedRangeNames.includes(pr.range.name)

    return matchesSearch && matchesProductCode && matchesProductName && matchesRangeName
  })

  // Sayfalama
  const totalPages = pageSize === -1 ? 1 : Math.ceil(filteredProductRanges.length / pageSize)
  const indexOfFirstRange = (currentPage - 1) * pageSize
  const indexOfLastRange = pageSize === -1 ? filteredProductRanges.length : indexOfFirstRange + pageSize
  const currentProductRanges = filteredProductRanges.slice(indexOfFirstRange, indexOfLastRange)

  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredProductRanges.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = filteredProductRanges.map((pr) => ({
      "Ürün Kodu": pr.product.code,
      "Ürün Adı": pr.product.name,
      "Aralık": pr.range.name,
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
      a.download = "urun-aralik-dagilim.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      try {
        const response = await fetch(`/api/product-ranges/export?seasonId=${session?.seasonId}&format=excel`)
        if (response.ok) {
          const blob = await response.blob()
          const url = window.URL.createObjectURL(blob)
          const a = document.createElement("a")
          a.href = url
          a.download = "urun-aralik-dagilim.xlsx"
          document.body.appendChild(a)
          a.click()
          window.URL.revokeObjectURL(url)
          document.body.removeChild(a)
        }
      } catch (error) {
        alert("Dosya indirilirken bir hata oluştu")
      }
    } else if (format === "pdf") {
      const doc = new jsPDF()
      const tableData = filteredProductRanges.map((pr) => [pr.product.code, pr.product.name, pr.range.name])
      const headers = ["Ürün Kodu", "Ürün Adı", "Aralık"]
      ;(doc as any).autoTable({
        head: [headers],
        body: tableData,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [59, 130, 246] },
      })
      doc.save("urun-aralik-dagilim.pdf")
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Ürün-Aralık Listele</h1>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Ürün-Aralık Dağılım Listesi</CardTitle>
            <CardDescription>
              Sezon bazlı ürün-aralık dağılımlarını görüntüleyin
            </CardDescription>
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
                    variant="outline"
                    onClick={() => handleExport("copy")}
                    size="sm"
                    disabled={!session?.seasonId || filteredProductRanges.length === 0}
                  >
                    Copy
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleExport("csv")}
                    size="sm"
                    disabled={!session?.seasonId || filteredProductRanges.length === 0}
                  >
                    CSV
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleExport("excel")}
                    size="sm"
                    disabled={!session?.seasonId || filteredProductRanges.length === 0}
                  >
                    Excel
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleExport("pdf")}
                    size="sm"
                    disabled={!session?.seasonId || filteredProductRanges.length === 0}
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
                    <tr className="border-b bg-gray-100">
                      <th className="text-left p-2 font-semibold">Ürün Kodu</th>
                      <th className="text-left p-2 font-semibold">Ürün Adı</th>
                      <th className="text-left p-2 font-semibold">Aralık</th>
                    </tr>
                    <tr className="border-b bg-gray-50">
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueProductCodes}
                          selected={selectedProductCodes}
                          onChange={setSelectedProductCodes}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueProductNames}
                          selected={selectedProductNames}
                          onChange={setSelectedProductNames}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                      <th className="text-left p-2">
                        <MultiSelect
                          options={uniqueRangeNames}
                          selected={selectedRangeNames}
                          onChange={setSelectedRangeNames}
                          placeholder="Filtrele..."
                          className="w-full"
                        />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentProductRanges.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-gray-500">
                          {!session?.seasonId
                            ? "Sezon bilgisi yükleniyor..."
                            : searchTerm || selectedProductCodes.length > 0 || selectedProductNames.length > 0 || selectedRangeNames.length > 0
                              ? "Filtre kriterlerine uygun kayıt bulunamadı"
                              : "Bu sezon için ürün-aralık dağılımı bulunamadı"}
                        </td>
                      </tr>
                    ) : (
                      currentProductRanges.map((pr) => (
                        <tr key={pr.id} className="border-b hover:bg-gray-50">
                          <td className="p-2">{pr.product.code}</td>
                          <td className="p-2">{pr.product.name}</td>
                          <td className="p-2">{pr.range.name}</td>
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
                    {indexOfFirstRange + 1}-{Math.min(indexOfLastRange, filteredProductRanges.length)} / {filteredProductRanges.length} kayıt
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
