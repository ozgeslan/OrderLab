"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { CardContent } from "@/components/ui/card"
import { Calendar } from "lucide-react"

interface Season {
  id: string
  code: string
  name: string
  status: string
  createdAt?: string
}

interface SeasonSelectModalProps {
  open: boolean
  onSelect: (seasonId: string) => void
  onClose?: () => void
  title?: string
  description?: string
}

export default function SeasonSelectModal({ 
  open, 
  onSelect,
  onClose,
  title = "Sezon Seçin",
  description = "Devam etmek için bir sezon seçin"
}: SeasonSelectModalProps) {
  const [seasons, setSeasons] = useState<Season[]>([])
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      loadSeasons()
    } else {
      // Modal kapandığında seçimi sıfırla
      setSelectedSeasonId("")
    }
  }, [open])

  const loadSeasons = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/seasons")
      if (response.ok) {
        const data = await response.json()
        
        // Sadece Aktif sezonları filtrele
        const activeSeasons = data.filter((s: Season) => s.status === "Aktif")
        
        // Aktif sezonları sırala (en yeni önce)
        const sorted = [...activeSeasons].sort((a: Season, b: Season) => {
          const dateA = new Date(a.createdAt || 0).getTime()
          const dateB = new Date(b.createdAt || 0).getTime()
          return dateB - dateA
        })
        
        setSeasons(sorted)
      }
    } catch (error) {
      console.error("Sezon yükleme hatası:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleConfirm = () => {
    if (selectedSeasonId) {
      onSelect(selectedSeasonId)
    }
  }

  const handleClose = () => {
    if (onClose) {
      onClose()
    }
  }

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-[560px] max-w-[560px] p-0 overflow-visible" onInteractOutside={(e) => e.preventDefault()}>
        {onClose && <DialogClose onClick={handleClose} className="z-50" />}
        <DialogHeader className="px-6 pt-6 pb-4 bg-gradient-to-r from-blue-50 to-indigo-50 relative">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Calendar className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-gray-900">{title}</DialogTitle>
              <DialogDescription className="text-gray-600 mt-1.5">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        
        <CardContent className="px-6 py-6 space-y-6 min-h-[250px] flex flex-col">
          <div className="space-y-2 flex-1">
            <label htmlFor="season-select" className="block text-sm font-semibold text-gray-700 mb-3">
              Sezon <span className="text-red-500">*</span>
            </label>
            <select
              id="season-select"
              value={selectedSeasonId}
              onChange={(e) => {
                console.log("Native select onChange:", e.target.value)
                setSelectedSeasonId(e.target.value)
              }}
              disabled={loading}
              className="h-11 w-full text-base border-2 border-gray-200 rounded-md px-3 py-2 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="">{loading ? "Yükleniyor..." : "Sezon seçin"}</option>
              {seasons.map((season) => (
                <option key={season.id} value={season.id}>
                  {season.code}
                </option>
              ))}
            </select>
          </div>
          
          <div className="w-full pt-4 border-t bg-white z-20 relative mt-auto">
            <Button
              onClick={handleConfirm}
              disabled={!selectedSeasonId || loading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold px-6 py-2.5 shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Yükleniyor..." : "Devam Et"}
            </Button>
          </div>
        </CardContent>
      </DialogContent>
    </Dialog>
  )
}
