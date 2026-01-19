"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import LoginDesignTab from "./components/login-design-tab"
import CustomerPanelDesignTab from "./components/customer-panel-design-tab"
import GroupNamingTab from "./components/group-naming-tab"
import ProductBannerSelectionTab from "./components/product-banner-selection-tab"
import FooterEditTab from "./components/footer-edit-tab"

export default function DesignPage() {
  const [activeTab, setActiveTab] = useState("login")

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Site Tasarım Yönetimi</h1>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="login">Giriş Ekranı Tasarım</TabsTrigger>
          <TabsTrigger value="banner">Bayi Panel Ekran Tasarımı</TabsTrigger>
          <TabsTrigger value="product-groups">Grup İsimlendirme</TabsTrigger>
          <TabsTrigger value="selection">Ürün - Grup Seçimi</TabsTrigger>
          <TabsTrigger value="footer">Footer Düzenleme</TabsTrigger>
        </TabsList>

        <TabsContent value="login" className="mt-6">
          <LoginDesignTab />
        </TabsContent>

        <TabsContent value="banner" className="mt-6">
          <CustomerPanelDesignTab />
        </TabsContent>

        <TabsContent value="product-groups" className="mt-6">
          <GroupNamingTab />
        </TabsContent>

        <TabsContent value="selection" className="mt-6">
          <ProductBannerSelectionTab />
        </TabsContent>

        <TabsContent value="footer" className="mt-6">
          <FooterEditTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
