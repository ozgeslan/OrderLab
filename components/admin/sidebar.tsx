"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { useSession } from "next-auth/react"
import { cn } from "@/lib/utils"
import SeasonSelectModal from "@/components/season-select-modal"
import {
  LayoutDashboard,
  Home,
  Upload,
  Layers,
  Package,
  Users,
  Ruler,
  Share2,
  Grid3x3,
  Network,
  Edit,
  CheckCircle,
  UserCog,
  Shield,
  Calendar,
  FileText,
  Link2,
  BarChart3,
  Settings,
  ChevronDown,
  ChevronRight,
} from "lucide-react"

type MenuItem = {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  subItems?: { href: string; label: string }[]
}

const menuItems: MenuItem[] = [
  { href: "/admin/dashboard", label: "Bayi Panel", icon: LayoutDashboard },
  { href: "/admin", label: "Anasayfa", icon: Home },
  { href: "/admin/assortments/size-matching", label: "Beden Eşleştirme", icon: Ruler },
  { href: "/admin/segments", label: "Segment Tanımlama", icon: Layers },
  { 
    href: "/admin/ranges", 
    label: "Aralık Tanımlama", 
    icon: Ruler,
    subItems: [
      { href: "/admin/ranges/list", label: "Aralık Listele" },
      { href: "/admin/ranges/entry", label: "Aralık Girişi" },
      { href: "/admin/ranges/bulk-entry", label: "Toplu Aralık Girişi" },
      { href: "/admin/ranges/edit", label: "Aralık Düzenleme" },
    ]
  },
  { 
    href: "/admin/assortments", 
    label: "Asorti Tanımlama", 
    icon: Grid3x3,
    subItems: [
      { href: "/admin/assortments/list", label: "Asorti Listele" },
      { href: "/admin/assortments/entry", label: "Asorti Girişi" },
      { href: "/admin/assortments/bulk-entry", label: "Toplu Asorti Girişi" },
      { href: "/admin/assortments/edit", label: "Asorti Düzenleme" },
    ]
  },
  { href: "/admin/products/upload", label: "Ürün Liste Yükleme", icon: Upload },
  { href: "/admin/segments/customer", label: "Cari Segment Tanımlama", icon: Users },
  { href: "/admin/segments/product", label: "Ürün Segment Dağılım", icon: Package },
  { 
    href: "/admin/assortments/distribution", 
    label: "Ürün Asorti Dağılım", 
    icon: Network,
    subItems: [
      { href: "/admin/assortments/distribution/list", label: "Ürün-Asorti Listele" },
      { href: "/admin/assortments/distribution/entry", label: "Ürün-Asorti Girişi" },
      { href: "/admin/assortments/distribution/bulk-entry", label: "Toplu Ürün-Asorti Girişi" },
      { href: "/admin/assortments/distribution/edit", label: "Ürün-Asorti Düzenleme" },
    ]
  },
  { 
    href: "/admin/ranges/distribution", 
    label: "Ürün Aralık Dağılım", 
    icon: Share2,
    subItems: [
      { href: "/admin/ranges/distribution/list", label: "Ürün-Aralık Listele" },
      { href: "/admin/ranges/distribution/entry", label: "Ürün-Aralık Girişi" },
      { href: "/admin/ranges/distribution/bulk-entry", label: "Toplu Ürün-Aralık Girişi" },
      { href: "/admin/ranges/distribution/edit", label: "Ürün-Aralık Düzenleme" },
    ]
  },
  { href: "/admin/orders/edit", label: "Sipariş Düzenleme", icon: Edit },
  { href: "/admin/orders/approval", label: "Sipariş Onay", icon: CheckCircle },
  { href: "/admin/users", label: "Kullanıcı Yönetimi", icon: UserCog },
  { href: "/admin/roles", label: "Rol Yönetimi", icon: Shield },
  { href: "/admin/seasons", label: "Sezon Yönetimi", icon: Calendar },
  { href: "/admin/orders/reporting", label: "Sipariş Raporlama", icon: BarChart3 },
  { href: "/admin/logs", label: "Log Raporlama", icon: FileText },
  { href: "/admin/coupling", label: "Küpleme", icon: Link2 },
  { href: "/admin/design", label: "Site Yönetim", icon: Settings },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { update } = useSession()
  const [openSubmenus, setOpenSubmenus] = useState<string[]>([])
  const [showCustomerPanelModal, setShowCustomerPanelModal] = useState(false)

  const toggleSubmenu = (href: string) => {
    setOpenSubmenus((prev) =>
      prev.includes(href) ? prev.filter((item) => item !== href) : [...prev, href]
    )
  }

  const isSubmenuOpen = (href: string) => openSubmenus.includes(href)

  const handleCustomerPanelClick = (e: React.MouseEvent) => {
    e.preventDefault()
    setShowCustomerPanelModal(true)
  }

  const handleCustomerPanelSeasonSelect = async (seasonId: string) => {
    try {
      await update({ seasonId })
      setShowCustomerPanelModal(false)
      // Bayi paneli route'una yönlendir
      router.push("/customer")
    } catch (error) {
      console.error("Bayi paneli geçiş hatası:", error)
    }
  }

  return (
    <div className="w-64 bg-gray-900 text-white min-h-screen fixed left-0 top-0 overflow-y-auto">
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-center h-28">
          <div className="relative w-[292px] h-[87px]">
            <Image
              src="/Logo/ASICS-Logo-beyaz(koyu zemin uzeri).png"
              alt="ASICS"
              fill
              className="object-contain"
              priority
            />
          </div>
        </div>
      </div>
      <nav className="p-2">
        <ul className="space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon
            const hasSubItems = item.subItems && item.subItems.length > 0
            const isActive = pathname === item.href || pathname?.startsWith(item.href + "/")
            const isSubmenuItemActive = item.subItems?.some(
              (subItem) => pathname === subItem.href || pathname?.startsWith(subItem.href + "/")
            )
            const isOpen = isSubmenuOpen(item.href)

            // Bayi Panel için özel işlem
            const isCustomerPanel = item.href === "/admin/dashboard"
            
            return (
              <li key={item.href}>
                {hasSubItems ? (
                  <>
                    <button
                      onClick={() => toggleSubmenu(item.href)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors",
                        isActive || isSubmenuItemActive
                          ? "bg-blue-600 text-white"
                          : "text-gray-300 hover:bg-gray-800 hover:text-white"
                      )}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-sm font-medium flex-1 text-left">{item.label}</span>
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>
                    {isOpen && item.subItems && (
                      <ul className="ml-4 mt-1 space-y-1">
                        {item.subItems.map((subItem) => {
                          const isSubActive =
                            pathname === subItem.href || pathname?.startsWith(subItem.href + "/")
                          return (
                            <li key={subItem.href}>
                              <Link
                                href={subItem.href}
                                className={cn(
                                  "flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm",
                                  isSubActive
                                    ? "bg-blue-700 text-white"
                                    : "text-gray-400 hover:bg-gray-800 hover:text-white"
                                )}
                              >
                                <span className="w-2 h-2 rounded-full bg-current ml-2"></span>
                                <span>{subItem.label}</span>
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </>
                ) : isCustomerPanel ? (
                  <button
                    onClick={handleCustomerPanelClick}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors",
                      isActive
                        ? "bg-blue-600 text-white"
                        : "text-gray-300 hover:bg-gray-800 hover:text-white"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                ) : (
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-md transition-colors",
                      isActive
                        ? "bg-blue-600 text-white"
                        : "text-gray-300 hover:bg-gray-800 hover:text-white"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </nav>

      <SeasonSelectModal
        open={showCustomerPanelModal}
        onSelect={handleCustomerPanelSeasonSelect}
        onClose={() => setShowCustomerPanelModal(false)}
        title="Bayi Paneli İçin Sezon Seçin"
        description="Bayi paneline geçmek için bir sezon seçin"
      />
    </div>
  )
}
