"use client"

import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import ListTab from "./components/list-tab"
import EntryTab from "./components/entry-tab"
import BulkEntryTab from "./components/bulk-entry-tab"
import EditTab from "./components/edit-tab"

export default function RangeDistribution() {
  const [activeTab, setActiveTab] = useState("list")

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Ürün-Aralık Dağılım</h1>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-6">
          <TabsTrigger value="list">Ürün-Aralık Listele</TabsTrigger>
          <TabsTrigger value="entry">Ürün-Aralık Girişi</TabsTrigger>
          <TabsTrigger value="bulk-entry">Toplu Ürün-Aralık Girişi</TabsTrigger>
          <TabsTrigger value="edit">Ürün-Aralık Düzenleme</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-6">
          <ListTab />
        </TabsContent>

        <TabsContent value="entry" className="mt-6">
          <EntryTab />
        </TabsContent>

        <TabsContent value="bulk-entry" className="mt-6">
          <BulkEntryTab />
        </TabsContent>

        <TabsContent value="edit" className="mt-6">
          <EditTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
