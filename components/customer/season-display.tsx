"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"

export default function SeasonDisplay() {
  const { data: session } = useSession()
  const [seasonName, setSeasonName] = useState<string>("")

  useEffect(() => {
    const loadSeasonName = async () => {
      if (session?.seasonId) {
        try {
          const response = await fetch(`/api/seasons/${session.seasonId}`)
          if (response.ok) {
            const season = await response.json()
            setSeasonName(season.name || season.code)
          } else {
            setSeasonName("")
          }
        } catch (error) {
          console.error("Sezon bilgisi yükleme hatası:", error)
          setSeasonName("")
        }
      } else {
        setSeasonName("")
      }
    }

    loadSeasonName()
  }, [session?.seasonId])

  if (!seasonName) {
    return null
  }

  return (
    <div className="text-center">
      <h2 className="text-xl md:text-2xl font-semibold text-gray-900">
        {seasonName}
      </h2>
    </div>
  )
}
