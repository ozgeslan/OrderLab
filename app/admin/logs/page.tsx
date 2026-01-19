"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Download, Search } from "lucide-react"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface Log {
  id: string
  userId: string | null
  userName: string | null
  userEmail: string | null
  action: string
  entity: string | null
  entityId: string | null
  description: string | null
  ipAddress: string | null
  userAgent: string | null
  method: string | null
  path: string | null
  statusCode: number | null
  seasonId: string | null
  seasonCode: string | null
  createdAt: string
}

interface User {
  id: string
  name: string | null
  email: string
}

export default function LogsPage() {
  const [logs, setLogs] = useState<Log[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [selectedUserId, setSelectedUserId] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [pageSize, setPageSize] = useState(50)
  const [searchTerm, setSearchTerm] = useState("")

  useEffect(() => {
    loadUsers()
    // İlk yüklemede log yükleme - tarih seçilene kadar bekle
  }, [])

  useEffect(() => {
    // Sadece tarih seçildiyse log yükle
    if (startDate && endDate) {
      loadLogs()
    }
  }, [startDate, endDate, selectedUserId, currentPage])

  const loadUsers = async () => {
    try {
      const response = await fetch("/api/users?pageSize=1000")
      if (response.ok) {
        const data = await response.json()
        setUsers(data.users || [])
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error("Kullanıcı listesi yükleme hatası:", response.status, errorData)
      }
    } catch (error) {
      console.error("Kullanıcı listesi yükleme hatası:", error)
    }
  }

  const loadLogs = async () => {
    if (!startDate || !endDate) {
      console.log("Tarih seçilmedi, log yüklenmiyor")
      return
    }

    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.append("startDate", startDate)
      params.append("endDate", endDate)
      if (selectedUserId !== "all") params.append("userId", selectedUserId)
      params.append("page", currentPage.toString())
      params.append("pageSize", pageSize === -1 ? "100000" : pageSize.toString())

      console.log("Log API Request:", params.toString())

      const response = await fetch(`/api/logs?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        console.log("Log API Response:", data)
        console.log("Logs count:", data.logs?.length || 0)
        setLogs(data.logs || [])
        setTotal(data.total || 0)
        setTotalPages(data.totalPages || 1)
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error("Log listesi yükleme hatası:", response.status, errorData)
        alert(`Hata: ${errorData.error || "Log listesi yüklenirken bir hata oluştu"}`)
      }
    } catch (error) {
      console.error("Log listesi yükleme hatası:", error)
      alert("Log listesi yüklenirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (logs.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = logs.map((log) => ({
      "Kullanıcı Adı": log.userName || log.userEmail || "-",
      "Log Adı": getPageName(log.path),
      "Sezon": log.seasonCode || "-",
      "Referans Numarası": log.entityId || "-",
      "Tarih": formatDate(log.createdAt),
      "Saat": formatTime(log.createdAt),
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
      a.download = `log-raporu-${new Date().toISOString().split("T")[0]}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      try {
        const params = new URLSearchParams()
        if (startDate) params.append("startDate", startDate)
        if (endDate) params.append("endDate", endDate)
        if (selectedUserId !== "all") params.append("userId", selectedUserId)

        const response = await fetch(`/api/logs/export?${params.toString()}`)
        if (response.ok) {
          const blob = await response.blob()
          const url = window.URL.createObjectURL(blob)
          const a = document.createElement("a")
          a.href = url
          a.download = `log-raporu-${new Date().toISOString().split("T")[0]}.xlsx`
          a.click()
          window.URL.revokeObjectURL(url)
        } else {
          alert("Excel export sırasında bir hata oluştu")
        }
      } catch (error) {
        console.error("Excel export hatası:", error)
        alert("Excel export sırasında bir hata oluştu")
      }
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
      doc.save(`log-raporu-${new Date().toISOString().split("T")[0]}.pdf`)
    }
  }

  const handleList = () => {
    setCurrentPage(1)
    loadLogs()
  }

  // Bugünün tarihini formatla (YYYY-MM-DD)
  const getTodayDate = () => {
    const today = new Date()
    return today.toISOString().split("T")[0]
  }

  // 30 gün öncesinin tarihini formatla
  const get30DaysAgoDate = () => {
    const date = new Date()
    date.setDate(date.getDate() - 30)
    return date.toISOString().split("T")[0]
  }

  // Path'ten ekran adını çıkaran fonksiyon
  const getPageName = (path: string | null): string => {
    if (!path) return "-"
    
    const pageMap: Record<string, string> = {
      "/admin/dashboard": "Admin Panel",
      "/admin/users": "Kullanıcı Yönetimi",
      "/admin/roles": "Rol Yönetimi",
      "/admin/seasons": "Sezon Yönetimi",
      "/admin/ranges": "Aralık Yönetimi",
      "/admin/logs": "Log Raporlama",
      "/customer": "Bayi Paneli",
      "/customer/products": "Ürünler",
      "/customer/product": "Ürün Detay",
      "/customer/search": "Ürün Arama",
      "/customer/season": "Sezon Seçimi",
      "/login": "Giriş Sayfası",
    }
    
    // Tam eşleşme varsa onu kullan
    if (pageMap[path]) {
      return pageMap[path]
    }
    
    // Kısmi eşleşme (örn: /customer/product/123 -> "Ürün Detay")
    if (path.startsWith("/customer/product/")) {
      return "Ürün Detay"
    }
    if (path.startsWith("/admin/")) {
      return "Admin Panel"
    }
    if (path.startsWith("/customer/")) {
      return "Bayi Paneli"
    }
    
    return path
  }

  // Tarih formatı için yardımcı fonksiyonlar
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString)
    return date.toISOString().split("T")[0] // YYYY-MM-DD
  }

  const formatTime = (dateString: string): string => {
    const date = new Date(dateString)
    const hours = String(date.getHours()).padStart(2, "0")
    const minutes = String(date.getMinutes()).padStart(2, "0")
    const seconds = String(date.getSeconds()).padStart(2, "0")
    const milliseconds = String(date.getMilliseconds()).padStart(3, "0")
    return `${hours}:${minutes}:${seconds}.${milliseconds}`
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Log Raporlama</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Filtreler</CardTitle>
          <CardDescription>Sisteme giriş yapan kullanıcıların hareketlerini filtreleyin</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Başlangıç Tarihi <span className="text-red-500">*</span>
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                placeholder="Başlangıç tarihi"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                Bitiş Tarihi <span className="text-red-500">*</span>
              </label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                placeholder="Bitiş tarihi"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Kullanıcı</label>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="all">Tümü</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name || user.email}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              onClick={handleList}
              disabled={!startDate || !endDate}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Listele
            </Button>
          </div>
        </CardContent>
      </Card>

      {logs.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Log Listesi</CardTitle>
                <CardDescription>
                  Toplam {total} kayıt bulundu
                </CardDescription>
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
                      disabled={logs.length === 0}
                      variant="outline"
                      size="sm"
                    >
                      Copy
                    </Button>
                    <Button
                      onClick={() => handleExport("csv")}
                      disabled={logs.length === 0}
                      variant="outline"
                      size="sm"
                    >
                      CSV
                    </Button>
                    <Button
                      onClick={() => handleExport("excel")}
                      disabled={logs.length === 0}
                      variant="outline"
                      size="sm"
                    >
                      Excel
                    </Button>
                    <Button
                      onClick={() => handleExport("pdf")}
                      disabled={logs.length === 0}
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
                          if (startDate && endDate) {
                            loadLogs()
                          }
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
                  <table className="w-full border-collapse min-w-full">
                    <thead>
                      <tr className="border-b bg-gray-100">
                        <th className="text-left p-2 font-semibold">
                          <div className="flex items-center gap-1">
                            Kullanıcı Adı
                            <span className="text-gray-400 text-xs">↑↓</span>
                          </div>
                        </th>
                        <th className="text-left p-2 font-semibold">
                          <div className="flex items-center gap-1">
                            Log Adı
                            <span className="text-gray-400 text-xs">↑↓</span>
                          </div>
                        </th>
                        <th className="text-left p-2 font-semibold">
                          <div className="flex items-center gap-1">
                            Sezon
                            <span className="text-gray-400 text-xs">↑↓</span>
                          </div>
                        </th>
                        <th className="text-left p-2 font-semibold">
                          <div className="flex items-center gap-1">
                            Referans Numarası
                            <span className="text-gray-400 text-xs">↑↓</span>
                          </div>
                        </th>
                        <th className="text-left p-2 font-semibold">
                          <div className="flex items-center gap-1">
                            Tarih
                            <span className="text-gray-400 text-xs">↑↓</span>
                          </div>
                        </th>
                        <th className="text-left p-2 font-semibold">
                          <div className="flex items-center gap-1">
                            Saat
                            <span className="text-gray-400 text-xs">↑↓</span>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let filteredLogs = logs
                        if (searchTerm) {
                          const search = searchTerm.toLowerCase()
                          filteredLogs = logs.filter(
                            (log) =>
                              (log.userName && log.userName.toLowerCase().includes(search)) ||
                              (log.userEmail && log.userEmail.toLowerCase().includes(search)) ||
                              (getPageName(log.path) && getPageName(log.path).toLowerCase().includes(search)) ||
                              (log.seasonCode && log.seasonCode.toLowerCase().includes(search)) ||
                              (log.entityId && log.entityId.toLowerCase().includes(search))
                          )
                        }
                        return filteredLogs.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center p-8 text-gray-500">
                              Seçilen kriterlere uygun log kaydı bulunamadı.
                            </td>
                          </tr>
                        ) : (
                          filteredLogs.map((log) => (
                            <tr key={log.id} className="border-b hover:bg-gray-50">
                              <td className="p-2 text-sm">{log.userName || log.userEmail || "-"}</td>
                              <td className="p-2 text-sm">{getPageName(log.path)}</td>
                              <td className="p-2 text-sm">{log.seasonCode || "-"}</td>
                              <td className="p-2 text-sm">{log.entityId || "-"}</td>
                              <td className="p-2 text-sm">{formatDate(log.createdAt)}</td>
                              <td className="p-2 text-sm">{formatTime(log.createdAt)}</td>
                            </tr>
                          ))
                        )
                      })()}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="mt-4 flex justify-between items-center">
                    <div className="text-sm text-gray-600">
                      Toplam {total} kayıt, Sayfa {currentPage} / {totalPages}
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
              </>
            )}
          </CardContent>
        </Card>
      )}

      {!loading && logs.length === 0 && startDate && endDate && (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-gray-500">Seçilen kriterlere uygun log kaydı bulunamadı.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
