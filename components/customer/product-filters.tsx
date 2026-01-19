"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MultiSelect } from "@/components/ui/multi-select"
import { X } from "lucide-react"

interface ProductFiltersProps {
  onFilterChange: (filters: Record<string, string[]>) => void
  availableOptions: {
    productGroup: string[]
    gender: string[]
    division: string[]
    sub1: string[]
    sub2: string[]
    collectionName: string[]
    color: string[]
  }
}

export default function ProductFilters({ onFilterChange, availableOptions }: ProductFiltersProps) {
  const [filters, setFilters] = useState<Record<string, string[]>>({
    productGroup: [],
    gender: [],
    division: [],
    sub1: [],
    sub2: [],
    collectionName: [],
    productName: [],
    color: [],
  })

  const handleFilterChange = (field: string, values: string[]) => {
    const newFilters = { ...filters, [field]: values }
    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const handleProductNameChange = (value: string) => {
    const newFilters = { ...filters, productName: value ? [value] : [] }
    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const clearFilters = () => {
    const emptyFilters = {
      productGroup: [],
      gender: [],
      division: [],
      sub1: [],
      sub2: [],
      collectionName: [],
      productName: [],
      color: [],
    }
    setFilters(emptyFilters)
    onFilterChange(emptyFilters)
  }

  const hasActiveFilters = Object.values(filters).some((arr) => arr.length > 0)

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Filtreler</h3>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="w-4 h-4 mr-1" />
            Temizle
          </Button>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Ürün Grubu</label>
          <MultiSelect
            options={availableOptions.productGroup}
            selected={filters.productGroup}
            onChange={(values) => handleFilterChange("productGroup", values)}
            placeholder="Seçiniz"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Cinsiyet</label>
          <MultiSelect
            options={availableOptions.gender}
            selected={filters.gender}
            onChange={(values) => handleFilterChange("gender", values)}
            placeholder="Seçiniz"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Division</label>
          <MultiSelect
            options={availableOptions.division}
            selected={filters.division}
            onChange={(values) => handleFilterChange("division", values)}
            placeholder="Seçiniz"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Sub1</label>
          <MultiSelect
            options={availableOptions.sub1}
            selected={filters.sub1}
            onChange={(values) => handleFilterChange("sub1", values)}
            placeholder="Seçiniz"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Sub2</label>
          <MultiSelect
            options={availableOptions.sub2}
            selected={filters.sub2}
            onChange={(values) => handleFilterChange("sub2", values)}
            placeholder="Seçiniz"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Koleksiyon</label>
          <MultiSelect
            options={availableOptions.collectionName}
            selected={filters.collectionName}
            onChange={(values) => handleFilterChange("collectionName", values)}
            placeholder="Seçiniz"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Ürün Adı</label>
          <Input
            placeholder="Ara..."
            value={filters.productName[0] || ""}
            onChange={(e) => handleProductNameChange(e.target.value)}
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-1 block">Renk</label>
          <MultiSelect
            options={availableOptions.color}
            selected={filters.color}
            onChange={(values) => handleFilterChange("color", values)}
            placeholder="Seçiniz"
          />
        </div>
      </div>

      {/* Seçili Filtreler */}
      {hasActiveFilters && (
        <div className="pt-4 border-t">
          <p className="text-sm font-medium mb-2">Seçili Filtreler:</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(filters).map(([key, values]) =>
              values.map((value) => (
                <span
                  key={`${key}-${value}`}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs"
                >
                  {value}
                  <button
                    onClick={() => {
                      const newValues = values.filter((v) => v !== value)
                      handleFilterChange(key, newValues)
                    }}
                    className="hover:text-blue-900"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
