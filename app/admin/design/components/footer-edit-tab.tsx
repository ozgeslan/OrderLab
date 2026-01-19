"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Save } from "lucide-react"

export default function FooterEditTab() {
  const [formData, setFormData] = useState({
    contactAddress: "",
    contactEmail: "",
    contactPhone: "",
    facebookUrl: "",
    instagramUrl: "",
    linkedinUrl: "",
    aboutUsLink: "",
    disclosureLink: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    loadFooterSettings()
  }, [])

  const loadFooterSettings = async () => {
    try {
      const response = await fetch("/api/admin/design/footer")
      if (response.ok) {
        const data = await response.json()
        if (data) {
          setFormData({
            contactAddress: data.contactAddress || "",
            contactEmail: data.contactEmail || "",
            contactPhone: data.contactPhone || "",
            facebookUrl: data.facebookUrl || "",
            instagramUrl: data.instagramUrl || "",
            linkedinUrl: data.linkedinUrl || "",
            aboutUsLink: data.aboutUsLink || "",
            disclosureLink: data.disclosureLink || "",
          })
        }
      }
    } catch (error) {
      console.error("Footer ayarları yüklenirken hata:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setSuccess("")

    try {
      const response = await fetch("/api/admin/design/footer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess("Footer ayarları başarıyla kaydedildi!")
        setTimeout(() => setSuccess(""), 3000)
      } else {
        setError(data.error || "Bir hata oluştu")
      }
    } catch (error) {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Footer Düzenleme</CardTitle>
        <CardDescription>
          Footer bilgileri sayfanın en altında küçük punto ile gösterilecektir. İletişim bilgileri, sosyal medya linkleri ve bilgilendirme linklerini düzenleyin.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* İletişim Bilgileri */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">İletişim Bilgileri</h3>
            <div>
              <label className="text-sm font-medium">Adres</label>
              <Input
                value={formData.contactAddress}
                onChange={(e) => setFormData({ ...formData, contactAddress: e.target.value })}
                placeholder="Sapphire Ofis; Emniyet Evleri mah. Eski Büyükdere cad. No:1 B1 Katı Kapı No:7-8-9, Kağıthane/İstanbul"
              />
            </div>
            <div>
              <label className="text-sm font-medium">E-posta</label>
              <Input
                type="email"
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                placeholder="toptan_satis@marlin.com.tr"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Telefon</label>
              <Input
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                placeholder="+90 (XXX) XXX XX XX"
              />
            </div>
          </div>

          {/* Sosyal Medya */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Sosyal Medya</h3>
            <div>
              <label className="text-sm font-medium">Facebook URL</label>
              <Input
                value={formData.facebookUrl}
                onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/..."
              />
            </div>
            <div>
              <label className="text-sm font-medium">Instagram URL</label>
              <Input
                value={formData.instagramUrl}
                onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                placeholder="https://instagram.com/..."
              />
            </div>
            <div>
              <label className="text-sm font-medium">LinkedIn URL</label>
              <Input
                value={formData.linkedinUrl}
                onChange={(e) => setFormData({ ...formData, linkedinUrl: e.target.value })}
                placeholder="https://linkedin.com/..."
              />
            </div>
          </div>

          {/* Bilgilendirme ve Sözleşmeler */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Bilgilendirme ve Sözleşmeler</h3>
            <div>
              <label className="text-sm font-medium">Hakkımızda Link</label>
              <Input
                value={formData.aboutUsLink}
                onChange={(e) => setFormData({ ...formData, aboutUsLink: e.target.value })}
                placeholder="/hakkimizda veya https://..."
              />
            </div>
            <div>
              <label className="text-sm font-medium">Aydınlatma Metni Link</label>
              <Input
                value={formData.disclosureLink}
                onChange={(e) => setFormData({ ...formData, disclosureLink: e.target.value })}
                placeholder="/aydinlatma-metni veya https://..."
              />
            </div>
          </div>

          <Button type="submit" disabled={loading} className="flex items-center gap-2">
            <Save className="w-4 h-4" />
            {loading ? "Kaydediliyor..." : "Kaydet"}
          </Button>

          {error && (
            <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md border border-red-200">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3 text-sm text-green-600 bg-green-50 rounded-md border border-green-200">
              {success}
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

