import { NextResponse } from "next/server";
import * as XLSX from "xlsx";

export async function GET() {
  const sampleRows = [
    {
      "Ad Soyad": "Örnek Öğrenci 1",
      "Gittiği Okul": "Atatürk Anadolu Lisesi",
      "Öğrenci No": "2026101",
      "Oda No": "101",
      "Sınıf / Bölüm": "10-A",
      Telefon: "0532 000 00 01",
    },
    {
      "Ad Soyad": "Örnek Öğrenci 2",
      "Gittiği Okul": "Cumhuriyet Fen Lisesi",
      "Öğrenci No": "2026102",
      "Oda No": "102",
      "Sınıf / Bölüm": "11-B",
      Telefon: "0532 000 00 02",
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet["!cols"] = [
    { wch: 24 },
    { wch: 26 },
    { wch: 14 },
    { wch: 10 },
    { wch: 16 },
    { wch: 18 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Ogrenciler");

  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="ogrenci-yukleme-sablonu.xlsx"',
    },
  });
}
