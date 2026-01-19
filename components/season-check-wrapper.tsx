"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import SeasonSelectModal from "@/components/season-select-modal"

export default function SeasonCheckWrapper({ children }: { children: React.ReactNode }) {
  const { data: session, status, update } = useSession()
  const router = useRouter()
  const [showModal, setShowModal] = useState(false)
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    if (status === "loading") return

    if (status === "unauthenticated") {
      router.push("/login")
      return
    }

    if (status === "authenticated" && session) {
      if (!session.seasonId) {
        setShowModal(true)
      } else {
        setIsChecking(false)
      }
    }
  }, [status, session, router])

  const handleSeasonSelect = async (seasonId: string) => {
    try {
      await update({ seasonId })
      setShowModal(false)
      setIsChecking(false)
      // Sayfayı yenile
      router.refresh()
    } catch (error) {
      console.error("Sezon seçim hatası:", error)
    }
  }

  if (isChecking || showModal) {
    return (
      <>
        {showModal && (
          <SeasonSelectModal
            open={showModal}
            onSelect={handleSeasonSelect}
            title="Sezon Seçin"
            description="Devam etmek için bir sezon seçin"
          />
        )}
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-gray-600">Yükleniyor...</p>
          </div>
        </div>
      </>
    )
  }

  return <>{children}</>
}
