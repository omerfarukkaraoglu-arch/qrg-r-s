import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { getSession, resolveInstitutionId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQrToken } from "@/lib/qr";

function normalizeHeader(header: string): string {
  return header
    .toLocaleLowerCase("tr-TR")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]/g, "");
}

function pickField(
  row: Record<string, unknown>,
  candidates: string[]
): string | null {
  for (const [key, val] of Object.entries(row)) {
    const norm = normalizeHeader(key);
    if (candidates.includes(norm) && val !== null && val !== undefined) {
      const str = String(val).trim();
      if (str.length > 0) return str;
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const requestedInstId = formData.get("institutionId")?.toString() || null;

    const institutionId = resolveInstitutionId(session, requestedInstId);
    if (!institutionId) {
      return NextResponse.json(
        { error: "Toplu yükleme için önce bir kurum seçmelisiniz." },
        { status: 400 }
      );
    }

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Lütfen bir Excel (.xlsx, .xls) veya CSV dosyası seçin." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(Buffer.from(arrayBuffer), { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return NextResponse.json(
        { error: "Dosyada okunabilir bir sayfa bulunamadı." },
        { status: 400 }
      );
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: "",
    });

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Dosyada hiç öğrenci satırı bulunamadı." },
        { status: 400 }
      );
    }

    let importedCount = 0;
    let skippedCount = 0;

    for (const row of rows) {
      let fullName = pickField(row, [
        "adsoyad",
        "adisoyadi",
        "ogrenciadi",
        "ogrenci",
        "isim",
        "isimsoyisim",
        "fullname",
        "name",
      ]);

      if (!fullName) {
        const firstName = pickField(row, ["ad", "adi", "firstname"]);
        const lastName = pickField(row, ["soyad", "soyadi", "lastname"]);
        if (firstName && lastName) {
          fullName = `${firstName} ${lastName}`;
        }
      }

      if (!fullName || fullName.length < 2) {
        skippedCount++;
        continue;
      }

      const schoolName = pickField(row, [
        "gittigiokul",
        "okul",
        "okuladi",
        "okulu",
        "lise",
        "universite",
        "school",
        "schoolname",
      ]);
      const studentNo = pickField(row, [
        "ogrencino",
        "ogrno",
        "numara",
        "no",
        "studentno",
        "tcno",
      ]);
      const roomNo = pickField(row, ["odano", "oda", "roomno", "room"]);
      const grade = pickField(row, [
        "sinif",
        "sinifbolum",
        "bolum",
        "grade",
        "class",
      ]);
      const phone = pickField(row, [
        "telefon",
        "tel",
        "gsm",
        "velitel",
        "phone",
      ]);

      await prisma.student.create({
        data: {
          fullName,
          schoolName,
          studentNo,
          roomNo,
          grade,
          phone,
          qrToken: generateQrToken(),
          institutionId,
          active: true,
        },
      });
      importedCount++;
    }

    return NextResponse.json({
      importedCount,
      skippedCount,
      message: `${importedCount} öğrenci başarıyla yüklendi.${
        skippedCount > 0 ? ` (${skippedCount} boş/geçersiz satır atlandı.)` : ""
      }`,
    });
  } catch (error) {
    console.error("Import students error:", error);
    return NextResponse.json(
      { error: "Dosya okunurken hata oluştu. Lütfen şablon formatını kontrol edin." },
      { status: 500 }
    );
  }
}
