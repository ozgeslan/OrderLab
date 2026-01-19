"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Search, User, ShoppingBag, Heart, Home, Package, Calendar, Key, BookOpen, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSession } from "next-auth/react"
import SeasonSelectModal from "@/components/season-select-modal"
import ChangePasswordDialog from "@/components/admin/change-password-dialog"

export default function HeaderShortcuts() {
  const router = useRouter()
  const { data: session, update } = useSession()
  const [showSearchModal, setShowSearchModal] = useState(false)
  const [searchCode, setSearchCode] = useState("")
  const [cartItemCount, setCartItemCount] = useState(0)
  const [showPasswordDialog, setShowPasswordDialog] = useState(false)
  const [showSeasonModal, setShowSeasonModal] = useState(false)
  const [showGuideDialog, setShowGuideDialog] = useState(false)

  useEffect(() => {
    // Sepet öğe sayısını yükle
    if (session?.seasonId) {
      loadCartCount()
    }
    
    // Sepet güncelleme event'ini dinle
    const handleCartUpdate = () => {
      loadCartCount()
    }
    
    window.addEventListener("cartUpdated", handleCartUpdate)
    return () => {
      window.removeEventListener("cartUpdated", handleCartUpdate)
    }
  }, [session?.seasonId])

  const loadCartCount = async () => {
    try {
      const response = await fetch("/api/customer/cart")
      if (response.ok) {
        const cart = await response.json()
        setCartItemCount(cart.items?.length || 0)
      }
    } catch (error) {
      console.error("Sepet yükleme hatası:", error)
    }
  }

  const handleSearch = () => {
    if (searchCode.trim()) {
      // Ürün kodu ile arama yap
      router.push(`/customer?search=${encodeURIComponent(searchCode.trim())}`)
      setShowSearchModal(false)
      setSearchCode("")
    }
  }

  const handleSeasonChange = async (seasonId: string) => {
    try {
      await update({ seasonId })
      setShowSeasonModal(false)
      window.location.reload()
    } catch (error) {
      console.error("Sezon değiştirme hatası:", error)
    }
  }

  const handleLogout = async () => {
    const { signOut } = await import("next-auth/react")
    await signOut({ redirect: false })
    router.push("/login")
  }

  return (
    <>
      <div className="flex items-center gap-1">
        {/* Arama İkonu */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowSearchModal(true)}
          className="p-2 h-9 w-9"
        >
          <Search className="w-5 h-5" />
        </Button>

        {/* Profil İkonu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="p-2 h-9 w-9">
              <User className="w-5 h-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => router.push("/customer/orders")}>
              <Package className="w-4 h-4 mr-2" />
              Siparişleri Görüntüle
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowSeasonModal(true)}>
              <Calendar className="w-4 h-4 mr-2" />
              Sezon/Cari Değiştir
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowPasswordDialog(true)}>
              <Key className="w-4 h-4 mr-2" />
              Şifre Güncelle
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowGuideDialog(true)}>
              <BookOpen className="w-4 h-4 mr-2" />
              Kullanım Kılavuzu
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout} className="text-red-600">
              <LogOut className="w-4 h-4 mr-2" />
              Çıkış
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Siparişlerim İkonu */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/customer/orders")}
          className="p-2 h-9 w-9"
        >
          <Package className="w-5 h-5" />
        </Button>

        {/* Favori İkonu */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/customer/favorites")}
          className="p-2 h-9 w-9"
        >
          <Heart className="w-5 h-5" />
        </Button>

        {/* Sepet İkonu */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/customer/cart")}
          className="p-2 h-9 w-9 relative"
        >
          <ShoppingBag className="w-5 h-5" />
          {cartItemCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
              {cartItemCount}
            </span>
          )}
        </Button>

        {/* Home İkonu */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/customer")}
          className="p-2 h-9 w-9"
        >
          <Home className="w-5 h-5" />
        </Button>
      </div>

      {/* Arama Modal */}
      <Dialog open={showSearchModal} onOpenChange={setShowSearchModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ürün Kodu ile Arama</DialogTitle>
            <DialogClose />
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Ürün kodu girin"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === "Enter") {
                  handleSearch()
                }
              }}
            />
            <Button onClick={handleSearch} className="w-full">
              Ara
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Sezon Seçim Modal */}
      <SeasonSelectModal
        open={showSeasonModal}
        onSelect={handleSeasonChange}
        onClose={() => setShowSeasonModal(false)}
        title="Sezon Değiştir"
        description="Farklı bir sezon seçin"
      />

      {/* Şifre Değiştir Dialog */}
      {session?.user?.id && (
        <ChangePasswordDialog
          open={showPasswordDialog}
          onClose={() => setShowPasswordDialog(false)}
          userId={session.user.id}
        />
      )}

      {/* Kullanım Kılavuzu Dialog */}
      {/* TODO: GuideUploadDialog veya benzeri bir bileşen eklenebilir */}
    </>
  )
}
