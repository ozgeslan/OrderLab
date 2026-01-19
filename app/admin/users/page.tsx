"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { MultiSelect } from "@/components/ui/multi-select"
import { Download, ChevronUp, ChevronDown, Search, Edit, Plus, List } from "lucide-react"
import * as XLSX from "xlsx"
import jsPDF from "jspdf"
import "jspdf-autotable"

interface User {
  id: string
  name: string | null
  email: string
  roleId: string | null
  roleRelation: {
    id: string
    name: string
  } | null
  status: string
  isHeadOfficeStaff: boolean
  productGroups: string | null
  genders: string | null
  lastLoginAt: string | null
  createdAt: string
  userCustomers: {
    id: string
    customerId: string
    authorization: boolean
    customer: {
      id: string
      mainCustomerCode: string
      mainCustomerName: string
      locationCode: string | null
      locationName: string | null
      customerCategory: string | null
    }
  }[]
}

interface Role {
  id: string
  name: string
}

interface Customer {
  id: string
  mainCustomerCode: string
  mainCustomerName: string
  locationCode: string | null
  locationName: string | null
  customerCategory: string | null
}

export default function UsersPage() {
  const [activeTab, setActiveTab] = useState<"create" | "list">("create")
  const [loading, setLoading] = useState(false)
  const [roles, setRoles] = useState<Role[]>([])
  const [productGroups, setProductGroups] = useState<string[]>([])
  const [genders, setGenders] = useState<string[]>([])
  const [customers, setCustomers] = useState<Customer[]>([]) // Mail bazlı filtrelenmiş cariler
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]) // Tüm cariler
  const [selectedCustomers, setSelectedCustomers] = useState<Record<string, boolean>>({})
  const [customerAuthorizations, setCustomerAuthorizations] = useState<Record<string, boolean>>({})

  // Form state
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [roleId, setRoleId] = useState("")
  const [status, setStatus] = useState("Aktif")
  const [isHeadOfficeStaff, setIsHeadOfficeStaff] = useState(false)
  const [selectedProductGroups, setSelectedProductGroups] = useState<string[]>([])
  const [selectedGenders, setSelectedGenders] = useState<string[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")

  // List state
  const [users, setUsers] = useState<User[]>([])
  const [filteredUsers, setFilteredUsers] = useState<User[]>([])
  const [pageSize, setPageSize] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState("")
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" } | null>(null)
  const [filters, setFilters] = useState({
    name: [] as string[],
    email: [] as string[],
    role: [] as string[],
    createdAt: [] as string[],
    lastLoginAt: [] as string[],
    status: [] as string[],
  })
  const [openDropdowns, setOpenDropdowns] = useState({
    name: false,
    email: false,
    role: false,
    createdAt: false,
    lastLoginAt: false,
    status: false,
  })
  const dropdownRefs = {
    name: useRef<HTMLDivElement>(null),
    email: useRef<HTMLDivElement>(null),
    role: useRef<HTMLDivElement>(null),
    createdAt: useRef<HTMLDivElement>(null),
    lastLoginAt: useRef<HTMLDivElement>(null),
    status: useRef<HTMLDivElement>(null),
  }

  useEffect(() => {
    loadRoles()
    loadProductGroups()
    loadGenders()
    loadAllCustomers() // Tüm carileri yükle
    if (activeTab === "list") {
      loadUsers()
    }
  }, [activeTab])

  useEffect(() => {
    if (activeTab === "list") {
      filterAndSortUsers()
    }
  }, [users, searchTerm, sortConfig, filters, pageSize, currentPage])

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

  const loadRoles = async () => {
    try {
      const response = await fetch("/api/roles")
      if (response.ok) {
        const data = await response.json()
        setRoles(data)
      } else {
        console.error("Rol yükleme hatası:", await response.text())
      }
    } catch (error) {
      console.error("Rol yükleme hatası:", error)
    }
  }

  const loadProductGroups = async () => {
    try {
      const response = await fetch("/api/products/groups")
      if (response.ok) {
        const data = await response.json()
        setProductGroups(data)
      }
    } catch (error) {
      console.error("Ürün grupları yükleme hatası:", error)
    }
  }

  const loadGenders = async () => {
    try {
      const response = await fetch("/api/products/genders")
      if (response.ok) {
        const data = await response.json()
        setGenders(data)
      }
    } catch (error) {
      console.error("Cinsiyet listesi yükleme hatası:", error)
    }
  }

  const loadAllCustomers = async () => {
    try {
      const response = await fetch("/api/customers?pageSize=10000")
      if (response.ok) {
        const data = await response.json()
        setAllCustomers(data.customers || [])
      }
    } catch (error) {
      console.error("Tüm cariler yükleme hatası:", error)
    }
  }

  const loadUsers = async () => {
    setLoading(true)
    try {
      const searchParam = searchTerm ? `&search=${encodeURIComponent(searchTerm)}` : ""
      const response = await fetch(`/api/users?page=${currentPage}&pageSize=${pageSize}${searchParam}`)
      if (response.ok) {
        const data = await response.json()
        setUsers(data.users || [])
        setFilteredUsers(data.users || [])
      } else {
        const errorData = await response.json().catch(() => ({ error: "Kullanıcılar yüklenirken bir hata oluştu" }))
        console.error("Kullanıcı yükleme hatası:", errorData.error)
      }
    } catch (error) {
      console.error("Kullanıcı yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const filterAndSortUsers = () => {
    let filtered = [...users]

    // Arama filtresi
    if (searchTerm) {
      filtered = filtered.filter(
        (user) =>
          user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          user.email.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Filtreler
    if (filters.name.length > 0) {
      filtered = filtered.filter((user) =>
        filters.name.some((name) => user.name?.toLowerCase().includes(name.toLowerCase()))
      )
    }

    if (filters.email.length > 0) {
      filtered = filtered.filter((user) =>
        filters.email.some((email) => user.email.toLowerCase().includes(email.toLowerCase()))
      )
    }

    if (filters.role.length > 0) {
      filtered = filtered.filter((user) =>
        filters.role.includes(user.roleRelation?.name || "")
      )
    }

    if (filters.status.length > 0) {
      filtered = filtered.filter((user) => filters.status.includes(user.status))
    }

    // Sıralama
    if (sortConfig) {
      filtered.sort((a, b) => {
        let aValue: any = a[sortConfig.key as keyof User]
        let bValue: any = b[sortConfig.key as keyof User]

        if (sortConfig.key === "roleRelation") {
          aValue = a.roleRelation?.name || ""
          bValue = b.roleRelation?.name || ""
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

    setFilteredUsers(filtered)
  }

  const handleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev?.key === key) {
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" }
      }
      return { key, direction: "asc" }
    })
  }

  const handleFetchCustomers = async () => {
    if (!email.trim()) {
      setError("Önce mail adresini giriniz")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/users/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), roleId: roleId || null }),
      })

      if (response.ok) {
        const data = await response.json()
        setCustomers(data) // Mail bazlı filtrelenmiş cariler
        // Seçili carileri sıfırla
        setSelectedCustomers({})
        setCustomerAuthorizations({})
      } else {
        const errorData = await response.json()
        setError(errorData.error || "Cari getirilemedi")
      }
    } catch (error) {
      setError("Cari getirilirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const handleSelectAllCustomers = () => {
    // Gösterilecek carileri belirle
    const selectedRole = roles.find((r) => r.id === roleId)
    const canFetch = selectedRole?.name === "Satış Yöneticisi" || selectedRole?.name === "Satış Müdürü"
    const displayedCustomers = customers.length > 0 && canFetch ? customers : allCustomers
    
    const allSelected = displayedCustomers.every((c) => selectedCustomers[c.id])
    const newSelected: Record<string, boolean> = {}
    displayedCustomers.forEach((c) => {
      newSelected[c.id] = !allSelected
    })
    setSelectedCustomers(newSelected)
  }

  const handleCustomerToggle = (customerId: string) => {
    setSelectedCustomers((prev) => ({
      ...prev,
      [customerId]: !prev[customerId],
    }))
  }

  const handleAuthorizationToggle = async (customerId: string, value: boolean) => {
    setCustomerAuthorizations((prev) => ({
      ...prev,
      [customerId]: value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccessMessage("")

    // Validasyonlar
    if (!name.trim()) {
      setError("Kullanıcı adı zorunludur")
      return
    }

    if (!email.trim()) {
      setError("Mail adresi zorunludur")
      return
    }

    if (!password.trim()) {
      setError("Şifre zorunludur")
      return
    }

    if (!roleId || !roleId.trim()) {
      setError("Kullanıcı rolü zorunludur. Lütfen bir rol seçin.")
      return
    }

    setLoading(true)
    try {
      const customerData = Object.entries(selectedCustomers)
        .filter(([_, selected]) => selected)
        .map(([customerId]) => ({
          customerId,
          authorization: customerAuthorizations[customerId] || false,
        }))

      const requestData = {
        name: name.trim(),
        email: email.trim(),
        password: password.trim(),
        roleId,
        status,
        isHeadOfficeStaff,
        productGroups: selectedProductGroups.length > 0 ? selectedProductGroups : [],
        genders: selectedGenders.length > 0 ? selectedGenders : [],
        customers: customerData,
      }

      if (editingId) {
        // Güncelleme
        const response = await fetch(`/api/users/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestData),
        })

        if (response.ok) {
          setSuccessMessage("Kullanıcı başarıyla güncellendi!")
          resetForm()
          if (activeTab === "list") {
            loadUsers()
          }
        } else {
          const data = await response.json()
          setError(data.error || "Kullanıcı güncellenirken bir hata oluştu")
        }
      } else {
        // Yeni oluşturma
        const response = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestData),
        })

        if (response.ok) {
          setSuccessMessage("Kullanıcı başarıyla oluşturuldu!")
          resetForm()
          if (activeTab === "list") {
            loadUsers()
          }
        } else {
          const errorData = await response.json().catch(() => ({ error: "Kullanıcı oluşturulurken bir hata oluştu" }))
          setError(errorData.error || "Kullanıcı oluşturulurken bir hata oluştu")
          console.error("Kullanıcı oluşturma hatası:", errorData)
        }
      }
    } catch (error) {
      setError("Kullanıcı kaydedilirken bir hata oluştu")
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setName("")
    setEmail("")
    setPassword("")
    setRoleId("")
    setStatus("Aktif")
    setIsHeadOfficeStaff(false)
    setSelectedProductGroups([])
    setSelectedGenders([])
    setCustomers([])
    setSelectedCustomers({})
    setCustomerAuthorizations({})
    setEditingId(null)
    setError("")
    setTimeout(() => setSuccessMessage(""), 3000)
  }

  const handleEdit = async (user: User) => {
    setActiveTab("create")
    setName(user.name || "")
    setEmail(user.email)
    setPassword("") // Şifre gösterilmez, yeni şifre girilmeli
    setRoleId(user.roleId || "")
    setStatus(user.status)
    setIsHeadOfficeStaff(user.isHeadOfficeStaff)
    setSelectedProductGroups(user.productGroups ? JSON.parse(user.productGroups) : [])
    setSelectedGenders(user.genders ? JSON.parse(user.genders) : [])
    setEditingId(user.id)
    setError("")
    setSuccessMessage("")

    // Kullanıcının carilerini yükle
    try {
      const response = await fetch(`/api/users/${user.id}/customers`)
      if (response.ok) {
        const data = await response.json()
        const customerIds: Record<string, boolean> = {}
        const auths: Record<string, boolean> = {}
        data.forEach((uc: any) => {
          customerIds[uc.customerId] = true
          auths[uc.customerId] = uc.authorization
        })
        setSelectedCustomers(customerIds)
        setCustomerAuthorizations(auths)
        // Carileri de yükle
        const customerList = data.map((uc: any) => uc.customer)
        setCustomers(customerList)
      }
    } catch (error) {
      console.error("Kullanıcı carileri yükleme hatası:", error)
    }
  }

  // Seçili rolün "Satış Yöneticisi" veya "Satış Müdürü" olup olmadığını kontrol et
  const selectedRole = roles.find((r) => r.id === roleId)
  const canFetchCustomers = selectedRole?.name === "Satış Yöneticisi" || selectedRole?.name === "Satış Müdürü"
  
  // Gösterilecek cariler: Eğer mail bazlı filtreleme yapıldıysa customers, değilse allCustomers
  const displayedCustomers = customers.length > 0 && canFetchCustomers ? customers : allCustomers

  // Sayfalama
  const totalPages = Math.ceil(filteredUsers.length / pageSize)
  const indexOfFirstUser = (currentPage - 1) * pageSize
  const indexOfLastUser = indexOfFirstUser + pageSize
  const currentUsers = filteredUsers.slice(indexOfFirstUser, indexOfLastUser)

  // Export functions
  const handleExport = async (format: "copy" | "csv" | "excel" | "pdf") => {
    if (filteredUsers.length === 0) {
      alert("Dışa aktarılacak veri yok")
      return
    }

    const data = filteredUsers.map((user) => ({
      "Kullanıcı Adı": user.name || "",
      "Mail Adresi": user.email,
      "Kullanıcı Rolü": user.roleRelation?.name || "",
      "Oluşturma Tarihi": new Date(user.createdAt).toLocaleDateString("tr-TR"),
      "Son Giriş Tarihi": user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString("tr-TR") : "",
      "Statü": user.status,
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
      a.download = "kullanicilar.csv"
      a.click()
      window.URL.revokeObjectURL(url)
    } else if (format === "excel") {
      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Kullanıcılar")
      XLSX.writeFile(wb, "kullanicilar.xlsx")
    } else if (format === "pdf") {
      const doc = new jsPDF()
      const tableData = filteredUsers.map((user) => [
        user.name || "",
        user.email,
        user.roleRelation?.name || "",
        new Date(user.createdAt).toLocaleDateString("tr-TR"),
        user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString("tr-TR") : "",
        user.status,
      ])
      const headers = ["Kullanıcı Adı", "Mail Adresi", "Kullanıcı Rolü", "Oluşturma Tarihi", "Son Giriş Tarihi", "Statü"]
      ;(doc as any).autoTable({
        head: [headers],
        body: tableData,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [59, 130, 246] },
      })
      doc.save("kullanicilar.pdf")
    }
  }

  // Her sütun için benzersiz değerleri hesapla
  const getUniqueValues = (field: keyof typeof filters) => {
    const values = new Set<string>()
    users.forEach((user) => {
      if (field === "name") {
        if (user.name) values.add(user.name)
      } else if (field === "email") {
        values.add(user.email)
      } else if (field === "role") {
        if (user.roleRelation?.name) values.add(user.roleRelation.name)
      } else if (field === "status") {
        values.add(user.status)
      } else if (field === "createdAt") {
        values.add(new Date(user.createdAt).toLocaleDateString("tr-TR"))
      } else if (field === "lastLoginAt") {
        if (user.lastLoginAt) {
          values.add(new Date(user.lastLoginAt).toLocaleDateString("tr-TR"))
        } else {
          values.add("-")
        }
      }
    })
    return Array.from(values).sort()
  }

  const uniqueNames = getUniqueValues("name")
  const uniqueEmails = getUniqueValues("email")
  const uniqueRoles = getUniqueValues("role")
  const uniqueStatuses = getUniqueValues("status")
  const uniqueCreatedDates = getUniqueValues("createdAt")
  const uniqueLastLoginDates = getUniqueValues("lastLoginAt")

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Kullanıcı Yönetimi</h1>

      {/* Tab Butonları */}
      <div className="flex gap-4 mb-6">
        <Button
          variant={activeTab === "create" ? "default" : "outline"}
          onClick={() => setActiveTab("create")}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Kullanıcı Oluştur
        </Button>
        <Button
          variant={activeTab === "list" ? "default" : "outline"}
          onClick={() => {
            setActiveTab("list")
            loadUsers()
          }}
          className="flex items-center gap-2"
        >
          <List className="w-4 h-4" />
          Kullanıcı Listeleme
        </Button>
      </div>

      {/* Kullanıcı Oluştur Sekmesi */}
      {activeTab === "create" && (
        <Card>
          <CardHeader>
            <CardTitle>Kullanıcı {editingId ? "Düzenle" : "Oluştur"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Kullanıcı Adı<span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Kullanıcı adı girin"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Mail Adresi<span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Mail adresi girin"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Şifre<span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Şifre girin"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Kullanıcı Rolü<span className="text-red-500">*</span>
                  </label>
                  <select
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                    className="w-full border rounded-md px-3 py-2 text-sm"
                  >
                    <option value="">Seçiniz</option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Statü<span className="text-red-500">*</span>
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full border rounded-md px-3 py-2 text-sm"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Pasif">Pasif</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Ürün Grubu</label>
                  <MultiSelect
                    options={productGroups}
                    selected={selectedProductGroups}
                    onChange={setSelectedProductGroups}
                    placeholder="Ürün grubu seçin (boş bırakılırsa tümü)"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Cinsiyet</label>
                  <MultiSelect
                    options={genders}
                    selected={selectedGenders}
                    onChange={setSelectedGenders}
                    placeholder="Cinsiyet seçin (boş bırakılırsa tümü)"
                  />
                </div>
                <div className="flex items-center">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isHeadOfficeStaff}
                      onChange={(e) => setIsHeadOfficeStaff(e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <span className="text-sm">
                      Olka Merkez Personeli mi?<span className="text-red-500">*</span>
                    </span>
                  </label>
                </div>
              </div>

              {/* Cari Getir Butonu */}
              {canFetchCustomers && (
                <div className="mb-4">
                  <Button
                    type="button"
                    onClick={handleFetchCustomers}
                    disabled={loading}
                    className="bg-orange-500 hover:bg-orange-600"
                  >
                    Cari Getir
                  </Button>
                </div>
              )}

              {/* Cari Listesi Tablosu - Her zaman göster */}
              {displayedCustomers.length > 0 && (
                <div className="mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-medium">Cariler</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSelectAllCustomers}
                    >
                      Tümünü Seç
                    </Button>
                  </div>
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="bg-gray-100">
                          <th className="border p-2 text-left">
                            <input
                              type="checkbox"
                              checked={displayedCustomers.length > 0 && displayedCustomers.every((c) => selectedCustomers[c.id])}
                              onChange={handleSelectAllCustomers}
                            />
                          </th>
                          <th className="border p-2 text-left">Ana Cari Kodu</th>
                          <th className="border p-2 text-left">Ana Cari Adı</th>
                          <th className="border p-2 text-left">Lokasyon Kodu</th>
                          <th className="border p-2 text-left">Lokasyon (Alt Bayi)</th>
                          <th className="border p-2 text-left">Müşteri Kategori</th>
                          <th className="border p-2 text-left">Yetkilendirme</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayedCustomers.map((customer) => (
                          <tr key={customer.id} className="hover:bg-gray-50">
                            <td className="border p-2">
                              <input
                                type="checkbox"
                                checked={selectedCustomers[customer.id] || false}
                                onChange={() => handleCustomerToggle(customer.id)}
                              />
                            </td>
                            <td className="border p-2">{customer.mainCustomerCode}</td>
                            <td className="border p-2">{customer.mainCustomerName}</td>
                            <td className="border p-2">{customer.locationCode || "-"}</td>
                            <td className="border p-2">{customer.locationName || "-"}</td>
                            <td className="border p-2">{customer.customerCategory || "-"}</td>
                            <td className="border p-2">
                              <label className="flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={customerAuthorizations[customer.id] || false}
                                  onChange={(e) => handleAuthorizationToggle(customer.id, e.target.checked)}
                                  disabled={!selectedCustomers[customer.id]}
                                  className="w-4 h-4 text-blue-600 rounded"
                                />
                                <span className="ml-2 text-sm">
                                  {customerAuthorizations[customer.id] ? "Aktif" : "Pasif"}
                                </span>
                              </label>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                  {error}
                </div>
              )}

              {successMessage && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm">
                  {successMessage}
                </div>
              )}

              <div className="flex gap-2">
                <Button type="submit" disabled={loading}>
                  {editingId ? "Güncelle" : "Kaydet"}
                </Button>
                <Button type="button" variant="outline" onClick={resetForm}>
                  Vazgeç
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Kullanıcı Listeleme Sekmesi */}
      {activeTab === "list" && (
        <Card>
          <CardHeader>
            <CardTitle>Kullanıcı Listeleme</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Export ve Sayfalama Kontrolleri */}
            <div className="flex justify-between items-center mb-4">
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
                    value={pageSize === filteredUsers.length ? -1 : pageSize}
                    onChange={(e) => {
                      const value = e.target.value === "-1" ? filteredUsers.length : Number(e.target.value)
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
            <div className="overflow-x-auto border rounded-lg">
              <table className="w-full border-collapse" style={{ minWidth: '1200px' }}>
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border p-2 text-left">Seçim</th>
                    <th className="border p-2 text-left">
                      <button
                        onClick={() => handleSort("name")}
                        className="flex items-center gap-1 hover:text-blue-600"
                      >
                        <span>Kullanıcı Adı</span>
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
                    <th className="border p-2 text-left">
                      <button
                        onClick={() => handleSort("email")}
                        className="flex items-center gap-1 hover:text-blue-600"
                      >
                        <span>Mail Adresi</span>
                        {sortConfig?.key === "email" ? (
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
                    <th className="border p-2 text-left">
                      <button
                        onClick={() => handleSort("roleRelation")}
                        className="flex items-center gap-1 hover:text-blue-600"
                      >
                        <span>Kullanıcı Rolü</span>
                        {sortConfig?.key === "roleRelation" ? (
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
                    <th className="border p-2 text-left">
                      <button
                        onClick={() => handleSort("createdAt")}
                        className="flex items-center gap-1 hover:text-blue-600"
                      >
                        <span>Oluşturma Tarihi</span>
                        {sortConfig?.key === "createdAt" ? (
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
                    <th className="border p-2 text-left">
                      <button
                        onClick={() => handleSort("lastLoginAt")}
                        className="flex items-center gap-1 hover:text-blue-600"
                      >
                        <span>Son Giriş Tarihi</span>
                        {sortConfig?.key === "lastLoginAt" ? (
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
                    <th className="border p-2 text-left">
                      <button
                        onClick={() => handleSort("status")}
                        className="flex items-center gap-1 hover:text-blue-600"
                      >
                        <span>Statü</span>
                        {sortConfig?.key === "status" ? (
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
                    <th className="border p-2 text-left min-w-[120px]">İşlemler</th>
                  </tr>
                  {/* Filtre Satırı */}
                  <tr className="bg-gray-50">
                    <td className="border p-2">
                      <input type="checkbox" />
                    </td>
                    <td className="border p-2">
                      <div ref={dropdownRefs.name} className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdowns((prev) => ({ ...prev, name: !prev.name }))}
                          className="w-full text-left border rounded px-2 py-1 text-sm flex items-center justify-between"
                        >
                          <span>Tümü</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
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
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFilters((prev) => ({
                                        ...prev,
                                        name: [...prev.name, value],
                                      }))
                                    } else {
                                      setFilters((prev) => ({
                                        ...prev,
                                        name: prev.name.filter((f) => f !== value),
                                      }))
                                    }
                                  }}
                                  className="w-4 h-4 text-blue-600 rounded mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="border p-2">
                      <div ref={dropdownRefs.email} className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdowns((prev) => ({ ...prev, email: !prev.email }))}
                          className="w-full text-left border rounded px-2 py-1 text-sm flex items-center justify-between"
                        >
                          <span>Tümü</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {openDropdowns.email && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueEmails.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.email.includes(value)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFilters((prev) => ({
                                        ...prev,
                                        email: [...prev.email, value],
                                      }))
                                    } else {
                                      setFilters((prev) => ({
                                        ...prev,
                                        email: prev.email.filter((f) => f !== value),
                                      }))
                                    }
                                  }}
                                  className="w-4 h-4 text-blue-600 rounded mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="border p-2">
                      <div ref={dropdownRefs.role} className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdowns((prev) => ({ ...prev, role: !prev.role }))}
                          className="w-full text-left border rounded px-2 py-1 text-sm flex items-center justify-between"
                        >
                          <span>Tümü</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {openDropdowns.role && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueRoles.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.role.includes(value)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFilters((prev) => ({
                                        ...prev,
                                        role: [...prev.role, value],
                                      }))
                                    } else {
                                      setFilters((prev) => ({
                                        ...prev,
                                        role: prev.role.filter((f) => f !== value),
                                      }))
                                    }
                                  }}
                                  className="w-4 h-4 text-blue-600 rounded mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="border p-2">
                      <div ref={dropdownRefs.createdAt} className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdowns((prev) => ({ ...prev, createdAt: !prev.createdAt }))}
                          className="w-full text-left border rounded px-2 py-1 text-sm flex items-center justify-between"
                        >
                          <span>Tümü</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {openDropdowns.createdAt && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueCreatedDates.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.createdAt.includes(value)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFilters((prev) => ({
                                        ...prev,
                                        createdAt: [...prev.createdAt, value],
                                      }))
                                    } else {
                                      setFilters((prev) => ({
                                        ...prev,
                                        createdAt: prev.createdAt.filter((f) => f !== value),
                                      }))
                                    }
                                  }}
                                  className="w-4 h-4 text-blue-600 rounded mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="border p-2">
                      <div ref={dropdownRefs.lastLoginAt} className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdowns((prev) => ({ ...prev, lastLoginAt: !prev.lastLoginAt }))}
                          className="w-full text-left border rounded px-2 py-1 text-sm flex items-center justify-between"
                        >
                          <span>Tümü</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {openDropdowns.lastLoginAt && (
                          <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-auto">
                            {uniqueLastLoginDates.map((value) => (
                              <label
                                key={value}
                                className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={filters.lastLoginAt.includes(value)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFilters((prev) => ({
                                        ...prev,
                                        lastLoginAt: [...prev.lastLoginAt, value],
                                      }))
                                    } else {
                                      setFilters((prev) => ({
                                        ...prev,
                                        lastLoginAt: prev.lastLoginAt.filter((f) => f !== value),
                                      }))
                                    }
                                  }}
                                  className="w-4 h-4 text-blue-600 rounded mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="border p-2">
                      <div ref={dropdownRefs.status} className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenDropdowns((prev) => ({ ...prev, status: !prev.status }))}
                          className="w-full text-left border rounded px-2 py-1 text-sm flex items-center justify-between"
                        >
                          <span>Tümü</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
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
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFilters((prev) => ({
                                        ...prev,
                                        status: [...prev.status, value],
                                      }))
                                    } else {
                                      setFilters((prev) => ({
                                        ...prev,
                                        status: prev.status.filter((f) => f !== value),
                                      }))
                                    }
                                  }}
                                  className="w-4 h-4 text-blue-600 rounded mr-2"
                                />
                                <span className="text-sm">{value}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="border p-2"></td>
                  </tr>
                </thead>
                <tbody>
                  {currentUsers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="border p-4 text-center text-gray-500">
                        {loading ? "Yükleniyor..." : "Kullanıcı bulunamadı"}
                      </td>
                    </tr>
                  ) : (
                    currentUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-gray-50">
                        <td className="border p-2">
                          <input type="checkbox" />
                        </td>
                        <td className="border p-2">
                          <button
                            onClick={() => handleEdit(user)}
                            className="text-blue-600 hover:underline"
                          >
                            {user.name || "-"}
                          </button>
                        </td>
                        <td className="border p-2">{user.email}</td>
                        <td className="border p-2">{user.roleRelation?.name || "-"}</td>
                        <td className="border p-2">
                          {new Date(user.createdAt).toLocaleDateString("tr-TR")}
                        </td>
                        <td className="border p-2">
                          {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString("tr-TR") : "-"}
                        </td>
                        <td className="border p-2">{user.status}</td>
                        <td className="border p-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(user)}
                            className="flex items-center gap-1"
                          >
                            <Edit className="w-4 h-4" />
                            Güncelle
                          </Button>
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
                  {indexOfFirstUser + 1}-{Math.min(indexOfLastUser, filteredUsers.length)} / {filteredUsers.length} kayıt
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
      )}
    </div>
  )
}
