"use client"

import { useState, useEffect } from "react"
import { Facebook, Instagram, Linkedin } from "lucide-react"

interface FooterSettings {
  contactAddress: string | null
  contactEmail: string | null
  contactPhone: string | null
  facebookUrl: string | null
  instagramUrl: string | null
  linkedinUrl: string | null
  aboutUsLink: string | null
  disclosureLink: string | null
}

export default function Footer() {
  const [footerSettings, setFooterSettings] = useState<FooterSettings | null>(null)

  useEffect(() => {
    loadFooterSettings()
  }, [])

  const loadFooterSettings = async () => {
    try {
      const response = await fetch("/api/customer/footer")
      if (response.ok) {
        const data = await response.json()
        setFooterSettings(data)
      }
    } catch (error) {
      console.error("Footer ayarları yükleme hatası:", error)
    }
  }

  if (!footerSettings) {
    return null
  }

  return (
    <footer className="bg-gray-900 text-white mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* İletişim Bilgileri */}
          <div>
            <h3 className="text-sm font-semibold mb-3">İletişim</h3>
            {footerSettings.contactAddress && (
              <p className="text-xs text-gray-400 mb-2">{footerSettings.contactAddress}</p>
            )}
            {footerSettings.contactEmail && (
              <p className="text-xs text-gray-400 mb-2">
                <a href={`mailto:${footerSettings.contactEmail}`} className="hover:text-white">
                  {footerSettings.contactEmail}
                </a>
              </p>
            )}
            {footerSettings.contactPhone && (
              <p className="text-xs text-gray-400">
                <a href={`tel:${footerSettings.contactPhone}`} className="hover:text-white">
                  {footerSettings.contactPhone}
                </a>
              </p>
            )}
          </div>

          {/* Linkler */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Bilgiler</h3>
            <ul className="space-y-1">
              {footerSettings.aboutUsLink && (
                <li>
                  <a href={footerSettings.aboutUsLink} className="text-xs text-gray-400 hover:text-white">
                    Hakkımızda
                  </a>
                </li>
              )}
              {footerSettings.disclosureLink && (
                <li>
                  <a href={footerSettings.disclosureLink} className="text-xs text-gray-400 hover:text-white">
                    Gizlilik Politikası
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Sosyal Medya */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Sosyal Medya</h3>
            <div className="flex gap-3">
              {footerSettings.facebookUrl && (
                <a
                  href={footerSettings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-400 hover:text-white"
                >
                  <Facebook className="w-5 h-5" />
                </a>
              )}
              {footerSettings.instagramUrl && (
                <a
                  href={footerSettings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-400 hover:text-white"
                >
                  <Instagram className="w-5 h-5" />
                </a>
              )}
              {footerSettings.linkedinUrl && (
                <a
                  href={footerSettings.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-400 hover:text-white"
                >
                  <Linkedin className="w-5 h-5" />
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="mt-6 pt-6 border-t border-gray-800 text-center text-xs text-gray-400">
          <p>&copy; {new Date().getFullYear()} ASICS. Tüm hakları saklıdır.</p>
        </div>
      </div>
    </footer>
  )
}
