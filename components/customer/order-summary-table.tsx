"use client"

import { useState } from "react"
import * as React from "react"
import { ChevronDown, ChevronRight } from "lucide-react"

interface OrderItem {
  id: string
  product: {
    id: string
    code: string
    name: string
    productCategory: string | null
    division: string | null
    gender: string | null
    productVertical: string | null
  }
  location: {
    locationCode: string | null
    locationName: string | null
  } | null
  quantity: number
  sizeQuantities: string | null // JSON
  unitPrice: any
  totalPrice: any
}

interface OrderSummaryTableProps {
  items: OrderItem[]
}

export default function OrderSummaryTable({ items }: OrderSummaryTableProps) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  const toggleRow = (key: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(key)) {
      newExpanded.delete(key)
    } else {
      newExpanded.add(key)
    }
    setExpandedRows(newExpanded)
  }

  // Kategori, Division, Cinsiyet bazlı gruplama
  const grouped: Record<
    string,
    Record<string, Record<string, { items: OrderItem[]; totalQuantity: number; totalAmount: number }>>
  > = {}

  for (const item of items) {
    const category = item.product.productCategory || "Diğer"
    const division = item.product.division || "Diğer"
    const gender = item.product.gender || "Diğer"

    if (!grouped[category]) {
      grouped[category] = {}
    }
    if (!grouped[category][division]) {
      grouped[category][division] = {}
    }
    if (!grouped[category][division][gender]) {
      grouped[category][division][gender] = {
        items: [],
        totalQuantity: 0,
        totalAmount: 0,
      }
    }

    const quantity = item.sizeQuantities
      ? Object.values(JSON.parse(item.sizeQuantities)).reduce(
          (sum: number, qty: any) => sum + Number(qty),
          0
        )
      : item.quantity

    grouped[category][division][gender].items.push(item)
    grouped[category][division][gender].totalQuantity += quantity
    grouped[category][division][gender].totalAmount += parseFloat(item.totalPrice.toString())
  }

  // Toplam hesaplama
  let grandTotalQuantity = 0
  let grandTotalAmount = 0

  Object.values(grouped).forEach((divisions) => {
    Object.values(divisions).forEach((genders) => {
      Object.values(genders).forEach((group) => {
        grandTotalQuantity += group.totalQuantity
        grandTotalAmount += group.totalAmount
      })
    })
  })

  // Product Vertical bazlı toplamlar
  const verticalTotals: Record<
    string,
    { totalQuantity: number; totalBafPrice: number; totalPsfPrice: number }
  > = {}

  for (const item of items) {
    const vertical = item.product.productVertical || "Diğer"
    if (!verticalTotals[vertical]) {
      verticalTotals[vertical] = {
        totalQuantity: 0,
        totalBafPrice: 0,
        totalPsfPrice: 0,
      }
    }

    const quantity = item.sizeQuantities
      ? Object.values(JSON.parse(item.sizeQuantities)).reduce(
          (sum: number, qty: any) => sum + Number(qty),
          0
        )
      : item.quantity

    verticalTotals[vertical].totalQuantity += quantity
    // BAF ve PSF fiyatlarını ayırt etmek için unitPrice kullanılabilir
    // Şimdilik totalPrice'ı her ikisine de ekliyoruz (gerçek uygulamada ayrı ayrı hesaplanmalı)
    const price = parseFloat(item.totalPrice.toString())
    verticalTotals[vertical].totalBafPrice += price
    verticalTotals[vertical].totalPsfPrice += price
  }

  return (
    <div className="space-y-6">
      {/* Özet Tablo */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Kategori</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Division</th>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Cinsiyet</th>
              <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                Toplam Adet
              </th>
              <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                Toplam Tutar
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(grouped).map(([category, divisions]) =>
              Object.entries(divisions).map(([division, genders], divIndex) => {
                const divTotalQuantity = Object.values(genders).reduce(
                  (sum, g) => sum + g.totalQuantity,
                  0
                )
                const divTotalAmount = Object.values(genders).reduce(
                  (sum, g) => sum + g.totalAmount,
                  0
                )
                const rowKey = `${category}-${division}`
                const isExpanded = expandedRows.has(rowKey)

                return (
                  <React.Fragment key={rowKey}>
                    <tr
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => toggleRow(rowKey)}
                    >
                      <td className="px-4 py-3 text-sm">
                        {divIndex === 0 ? category : ""}
                      </td>
                      <td className="px-4 py-3 text-sm flex items-center gap-2">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                        {division}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {Object.keys(genders).length} cinsiyet
                      </td>
                      <td className="px-4 py-3 text-sm text-right">{divTotalQuantity}</td>
                      <td className="px-4 py-3 text-sm text-right">
                        €{divTotalAmount.toFixed(2)}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={5} className="px-4 py-4 bg-gray-50">
                          <table className="w-full">
                            <thead className="bg-white">
                              <tr>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-600">
                                  Cinsiyet
                                </th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-600">
                                  Toplam Adet
                                </th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-600">
                                  Toplam Tutar
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(genders).map(([gender, group]) => (
                                <tr key={gender} className="border-t">
                                  <td className="px-4 py-2 text-sm">{gender}</td>
                                  <td className="px-4 py-2 text-sm text-right">
                                    {group.totalQuantity}
                                  </td>
                                  <td className="px-4 py-2 text-sm text-right">
                                    €{group.totalAmount.toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })
            )}
            <tr className="bg-gray-100 font-semibold">
              <td colSpan={3} className="px-4 py-3 text-sm">
                GENEL TOPLAM
              </td>
              <td className="px-4 py-3 text-sm text-right">{grandTotalQuantity}</td>
              <td className="px-4 py-3 text-sm text-right">€{grandTotalAmount.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Product Vertical Bazlı Özet */}
      <div className="border rounded-lg overflow-hidden">
        <h3 className="px-4 py-3 bg-gray-50 text-sm font-semibold text-gray-700">
          Product Vertical Bazlı Özet
        </h3>
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                Product Vertical
              </th>
              <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                Toplam Adet
              </th>
              <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                Toplam BAF €
              </th>
              <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                Toplam PSF €
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(verticalTotals).map(([vertical, totals]) => (
              <tr key={vertical} className="border-t">
                <td className="px-4 py-3 text-sm">{vertical}</td>
                <td className="px-4 py-3 text-sm text-right">{totals.totalQuantity}</td>
                <td className="px-4 py-3 text-sm text-right">
                  €{totals.totalBafPrice.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-sm text-right">
                  €{totals.totalPsfPrice.toFixed(2)}
                </td>
              </tr>
            ))}
            <tr className="bg-gray-100 font-semibold">
              <td className="px-4 py-3 text-sm">GENEL TOPLAM</td>
              <td className="px-4 py-3 text-sm text-right">{grandTotalQuantity}</td>
              <td className="px-4 py-3 text-sm text-right">€{grandTotalAmount.toFixed(2)}</td>
              <td className="px-4 py-3 text-sm text-right">€{grandTotalAmount.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
