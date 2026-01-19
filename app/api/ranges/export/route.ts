import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import * as XLSX from "xlsx"

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const format = searchParams.get("format") || "excel"
    const status = searchParams.get("status")

    const where: any = {}
    if (status && status !== "all") {
      where.status = status
    }

    const ranges = await prisma.range.findMany({
      where,
      include: {
        items: true,
      },
      orderBy: {
        name: "asc",
      },
    })

    // Veriyi formatla
    const data = [
      ["Aralık Kodu", "Aralık Açıklaması", "Beden US", "Statü"],
      ...ranges.flatMap((range) => {
        if (range.items.length === 0) {
          return [[range.name, range.description || "", "", range.status]]
        }
        return range.items.map((item, index) => [
          index === 0 ? range.name : "",
          index === 0 ? (range.description || "") : "",
          item.sizeUS,
          index === 0 ? range.status : "",
        ])
      }),
    ]

    // Format'a göre export
    if (format === "csv") {
      const csvContent = data.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n")
      return new NextResponse(csvContent, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="aralik-listesi.csv"',
        },
      })
    } else if (format === "copy") {
      // Copy formatı için tab-separated text
      const textContent = data.map((row) => row.join("\t")).join("\n")
      return new NextResponse(textContent, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": 'attachment; filename="aralik-listesi.txt"',
        },
      })
    } else if (format === "pdf") {
      // PDF oluştur (dynamic import kullanarak)
      const { default: jsPDF } = await import("jspdf")
      const autoTable = (await import("jspdf-autotable")).default
      
      const doc = new jsPDF()
      
      // Başlık ekle
      doc.setFontSize(16)
      doc.text("Aralık Listesi", 14, 15)
      
      // Tablo oluştur (başlık satırını çıkar)
      const tableData = data.slice(1).map((row) => [
        row[0] || "",
        row[1] || "",
        row[2] || "",
        row[3] || "",
      ])
      
      autoTable(doc, {
        head: [data[0]], // İlk satır başlık
        body: tableData,
        startY: 25,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [66, 139, 202], textColor: 255, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 245, 245] },
      })
      
      const pdfBuffer = Buffer.from(doc.output("arraybuffer"))
      return new NextResponse(pdfBuffer, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="aralik-listesi.pdf"',
        },
      })
    } else {
      // Excel formatında export
      const worksheet = XLSX.utils.aoa_to_sheet(data)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, "Aralık Listesi")
      const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })
      return new NextResponse(excelBuffer, {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="aralik-listesi.xlsx"',
        },
      })
    }
  } catch (error) {
    console.error("Export hatası:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
