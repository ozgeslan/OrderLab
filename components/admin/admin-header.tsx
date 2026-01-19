"use client"

import { signOut, useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import { LogOut, Key, BookOpen, User, Calendar } from "lucide-react"
import { Button } from "@/components/ui/button"
import ChangePasswordDialog from "./change-password-dialog"
import GuideUploadDialog from "./guide-upload-dialog"
import SeasonSelectModal from "@/components/season-select-modal"

interface AdminHeaderProps {
  user: {
    email?: string | null
    name?: string | null
    id?: string | null
  }
}

export default function AdminHeader({ user }: AdminHeaderProps) {
  const router = useRouter()
  const { data: session, update } = useSession()
  const [showPasswordDialog, setShowPasswordDialog] = useState(false)
  const [showGuideDialog, setShowGuideDialog] = useState(false)
  const [showSeasonModal, setShowSeasonModal] = useState(false)
  const [currentSeasonName, setCurrentSeasonName] = useState<string>("")

  useEffect(() => {
    // Sezon bilgisini yükle
    if (session?.seasonId) {
      loadSeasonName(session.seasonId)
    } else {
      setCurrentSeasonName("Sezon Seçilmedi")
    }
  }, [session?.seasonId])

  const loadSeasonName = async (seasonId: string) => {
    try {
      const response = await fetch(`/api/seasons/${seasonId}`)
      if (response.ok) {
        const season = await response.json()
        setCurrentSeasonName(`${season.code} - ${season.name}`)
      } else {
        setCurrentSeasonName("Sezon Bulunamadı")
      }
    } catch (error) {
      console.error("Sezon bilgisi yükleme hatası:", error)
      setCurrentSeasonName("Sezon Yüklenemedi")
    }
  }

  const handleLogout = async () => {
    await signOut({ redirect: false })
    router.push("/login")
  }

  const handleSeasonChange = async (seasonId: string) => {
    try {
      await update({ seasonId })
      setShowSeasonModal(false)
      // Sayfayı yenile
      router.refresh()
      // Tüm ekranları yenilemek için window.location.reload() kullan
      window.location.reload()
    } catch (error) {
      console.error("Sezon değiştirme hatası:", error)
    }
  }

  return (
    <>
      <header className="bg-white shadow-sm border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-gray-800">Admin Panel</h1>
          <div className="flex items-center gap-4">
            <Button
              onClick={() => setShowSeasonModal(true)}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              {currentSeasonName || "Sezon Seç"}
            </Button>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <User className="w-4 h-4" />
              <span>{user.name || user.email}</span>
            </div>
            <Button
              onClick={() => setShowGuideDialog(true)}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              Kılavuz Yükle
            </Button>
            <Button
              onClick={() => setShowPasswordDialog(true)}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <Key className="w-4 h-4" />
              Şifre Değiştir
            </Button>
            <Button
              onClick={handleLogout}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 text-red-600 hover:text-red-700 hover:border-red-300"
            >
              <LogOut className="w-4 h-4" />
              Çıkış Yap
            </Button>
          </div>
        </div>
      </header>

      <ChangePasswordDialog
        open={showPasswordDialog}
        onClose={() => setShowPasswordDialog(false)}
        userId={user.id || ""}
      />

      <GuideUploadDialog
        open={showGuideDialog}
        onClose={() => setShowGuideDialog(false)}
      />

      <SeasonSelectModal
        open={showSeasonModal}
        onSelect={handleSeasonChange}
        onClose={() => setShowSeasonModal(false)}
        title="Sezon Değiştir"
        description="Farklı bir sezon seçin"
      />
    </>
  )
}

