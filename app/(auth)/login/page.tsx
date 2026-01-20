"use client"

import { useState, useEffect } from "react"
import { signIn, useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, LogOut } from "lucide-react"
import { signOut } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import SeasonSelectModal from "@/components/season-select-modal"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null)
  const [showSeasonModal, setShowSeasonModal] = useState(false)
  const { data: session, update } = useSession()

  // Sayfa yüklendiğinde localStorage'dan "Beni Hatırla" durumunu oku
  useEffect(() => {
    const savedRememberMe = localStorage.getItem("rememberMe")
    if (savedRememberMe === "true") {
      setRememberMe(true)
    }
    loadBackground()
  }, [])

  const loadBackground = async () => {
    try {
      console.log("Arka plan yükleniyor...")
      
      // Timeout ile API çağrısı
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 saniye timeout
      
      try {
        const response = await fetch("/api/admin/design/login-background/public", {
          signal: controller.signal
        })
        clearTimeout(timeoutId)
        
        console.log("API Response status:", response.status)
        if (response.ok) {
          const data = await response.json()
          console.log("Arka plan API response:", data)
          if (data && data.imageUrl) {
            console.log("Arka plan görseli ayarlanıyor:", data.imageUrl)
            const fullUrl = window.location.origin + data.imageUrl
            console.log("Tam görsel URL:", fullUrl)
            
            // Görselin erişilebilir olup olmadığını test et
            const img = new Image()
            img.onload = () => {
              console.log("✅ Görsel başarıyla yüklendi:", fullUrl)
              setBackgroundImage(data.imageUrl)
            }
            img.onerror = () => {
              console.error("❌ Görsel yüklenemedi:", fullUrl)
              console.error("Görsel yolu kontrol ediliyor...")
              setBackgroundImage(null)
            }
            img.src = fullUrl
          } else {
            console.log("Arka plan görseli bulunamadı, varsayılan kullanılacak")
            console.log("Data:", data)
            setBackgroundImage(null)
          }
        } else {
          const errorText = await response.text().catch(() => "Unknown error")
          console.error("Arka plan API hatası:", response.status, response.statusText)
          console.error("Hata detayı:", errorText)
          setBackgroundImage(null)
        }
      } catch (fetchError: any) {
        clearTimeout(timeoutId)
        if (fetchError.name === 'AbortError') {
          console.warn("Arka plan yükleme zaman aşımına uğradı, varsayılan kullanılacak")
        } else {
          throw fetchError
        }
        setBackgroundImage(null)
      }
    } catch (error) {
      console.error("Arka plan yüklenirken hata:", error)
      setBackgroundImage(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      // "Beni Hatırla" seçeneğini localStorage'a kaydet
      if (rememberMe) {
        localStorage.setItem("rememberMe", "true")
      } else {
        localStorage.removeItem("rememberMe")
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })

      if (result?.error) {
        setError("E-posta veya şifre hatalı")
        setLoading(false)
        return
      }

      // Session'ın güncellenmesi için kısa bir bekleme
      await new Promise(resolve => setTimeout(resolve, 100))

      // Get user role from session
      const response = await fetch("/api/auth/session")
      const sessionData = await response.json()

      console.log("Session data:", sessionData) // Debug için

      // Role kontrolü: admin, customer veya user (bayi paneli yetkisi varsa)
      const userRole = sessionData?.user?.role
      if (userRole === "admin" || userRole === "customer" || userRole === "user") {
        // "user" rolü için bayi paneli yetkisi kontrolü yap
        if (userRole === "user") {
          try {
            const customerCheckResponse = await fetch("/api/auth/check-customer-access")
            const customerCheckData = await customerCheckResponse.json()
            
            if (!customerCheckData.hasAccess) {
              setError("Bayi paneli yetkiniz bulunmamaktadır")
              setLoading(false)
              return
            }
          } catch (error) {
            console.error("Customer access check error:", error)
            // Hata durumunda devam et, belki yetki vardır
          }
        }
        
        // Sezon seçim modal'ını göster
        setLoading(false) // Loading state'i kapat
        setShowSeasonModal(true)
      } else {
        setError("Yetkiniz bulunmamaktadır")
        setLoading(false)
        router.push("/login")
      }
    } catch (error) {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.")
      setLoading(false)
    }
  }

  const handleSeasonSelect = async (seasonId: string) => {
    try {
      setLoading(true) // Loading state'i aç
      // Session'ı güncelle
      await update({ seasonId })
      
      // Session'ın güncellenmesi için kısa bir bekleme
      await new Promise(resolve => setTimeout(resolve, 200))
      
      // Session'ı tekrar kontrol et
      const response = await fetch("/api/auth/session")
      const sessionData = await response.json()

      console.log("Session after season select:", sessionData) // Debug için

      setShowSeasonModal(false)
      setLoading(false) // Loading state'i kapat
      
      // Merkez personeli kontrolü
      const isHeadOfficeStaff = sessionData?.user?.isHeadOfficeStaff || false
      
      if (isHeadOfficeStaff) {
        // Merkez personeli ise admin paneline yönlendir
        router.push("/admin/dashboard")
      } else {
        // Merkez personeli değilse direkt customer paneline yönlendir
        router.push("/customer")
      }
    } catch (error) {
      console.error("Sezon seçim hatası:", error)
      setError("Sezon seçilirken bir hata oluştu")
      setLoading(false) // Hata durumunda da loading'i kapat
    }
  }

  const handleLogout = async () => {
    try {
      await signOut({ redirect: false, callbackUrl: "/login" })
      // Session'ı tamamen temizlemek için window.location kullan
      window.location.href = "/login"
    } catch (error) {
      console.error("Logout hatası:", error)
      // Hata durumunda da sayfayı yenile
      window.location.href = "/login"
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Full Background Image */}
      {backgroundImage && (
        <div className="fixed inset-0 z-0">
          <img
            src={backgroundImage}
            alt="Background"
            className="w-full h-full object-cover"
            style={{ display: 'block' }}
            onLoad={() => console.log("✅ Görsel render edildi:", backgroundImage)}
            onError={(e) => {
              console.error("❌ Görsel render hatası:", backgroundImage)
              console.error("Event:", e)
            }}
          />
          {/* Light overlay for better readability - removed purple effect */}
          <div className="absolute inset-0 bg-black/20" />
        </div>
      )}
      {!backgroundImage && (
        <div className="fixed inset-0 z-0 bg-gray-100" />
      )}

      {/* Content */}
      <div className="relative z-10 w-full max-w-md mx-auto">
        {/* Logout Butonu - Eğer session varsa */}
        {session && (
          <div className="mb-4 flex justify-end">
            <Button
              onClick={handleLogout}
              variant="outline"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:border-red-300 border-red-200"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Çıkış Yap
            </Button>
          </div>
        )}
        
        <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm">
            <CardHeader className="space-y-1 text-center">
              <CardTitle className="text-3xl font-bold text-gray-800">
                Hoş Geldiniz
              </CardTitle>
              <CardDescription className="text-gray-600">
                Hesabınıza giriş yapın
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium text-gray-700">
                    E-posta
                  </label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="ornek@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-12"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium text-gray-700">
                    Şifre
                  </label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="h-12 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none"
                      aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex items-center">
                  <input
                    id="rememberMe"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 text-purple-600 bg-gray-100 border-gray-300 rounded focus:ring-purple-500 focus:ring-2"
                  />
                  <label htmlFor="rememberMe" className="ml-2 text-sm text-gray-700 cursor-pointer">
                    Beni Hatırla
                  </label>
                </div>
                {error && (
                  <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md border border-red-200">
                    {error}
                  </div>
                )}
                <Button
                  type="submit"
                  className="w-full h-12 bg-purple-600 hover:bg-purple-700 text-white font-semibold"
                  disabled={loading}
                >
                  {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      
      <SeasonSelectModal
        open={showSeasonModal}
        onSelect={handleSeasonSelect}
        title="Sezon Seçin"
        description="Devam etmek için bir sezon seçin"
      />
    </div>
  )
}
