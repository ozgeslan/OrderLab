import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { redirect } from "next/navigation"
import SeasonCheckWrapper from "@/components/season-check-wrapper"
import HeaderShortcuts from "@/components/customer/header-shortcuts"
import SeasonDisplay from "@/components/customer/season-display"
import NavigationMenu from "@/components/customer/navigation-menu"
import Image from "next/image"

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session) {
    redirect("/login")
  }

  // Admin ve customer rolleri erişebilir
  if (session.user.role !== "customer" && session.user.role !== "admin") {
    redirect("/login")
  }

  return (
    <SeasonCheckWrapper>
      <div className="min-h-screen bg-gray-50">
        {/* Üst Header - Logo ve İkonlar */}
        <header className="bg-white border-b sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-between">
              {/* Sol: Logo */}
              <div className="relative w-[180px] h-[50px] flex-shrink-0">
                <Image
                  src="/Logo/ASICS-Logo-beyaz(koyu zemin uzeri).png"
                  alt="ASICS"
                  fill
                  className="object-contain object-left"
                  priority
                />
              </div>
              
              {/* Sağ: İkonlar */}
              <div className="flex items-center gap-1">
                <HeaderShortcuts />
              </div>
            </div>
          </div>
        </header>

        {/* Navigasyon Menüsü - Sezon bilgisinin üstünde */}
        <NavigationMenu />

        {/* Sezon Bilgisi - Küçük Punto */}
        <div className="bg-white border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <SeasonDisplay />
          </div>
        </div>

        {/* Ana İçerik */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </div>
    </SeasonCheckWrapper>
  )
}
