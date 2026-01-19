"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface ProductSortProps {
  value: "asc" | "desc"
  onChange: (value: "asc" | "desc") => void
}

export default function ProductSort({ value, onChange }: ProductSortProps) {
  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border">
      <label className="text-sm font-medium mb-2 block">Sıralama</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="asc">Artan Fiyat</SelectItem>
          <SelectItem value="desc">Azalan Fiyat</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
