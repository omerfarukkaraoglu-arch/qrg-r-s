import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { getSession, resolveInstitutionId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatIstanbulTime, getIstanbulDateKey } from "@/lib/time";

function methodLabel(method: string): string {
  if (method === "QR_PHONE") return "Telefon QR";
  if (method === "QR_KIOSK") return "Kiosk QR";
  if (method === "MANUAL") return "Manuel (Admin)";
  return method;
}

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateKey =
      searchParams.get("date")?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ||
      getIstanbulDateKey();
    const requestedInstId = searchParams.get("institutionId");
    const institutionId = resolveInstitutionId(session, requestedInstId);

    const students = await prisma.student.findMany({
      where: {
        active: true,
        ...(institutionId ? { institutionId } : {}),
      },
      orderBy: { fullName: "asc" },
      include: {
        institution: { select: { name: true } },
        checkIns: {
          where: { dateKey },
          take: 1,
        },
      },
    });

    const rows = students.map((s, idx) => {
      const ci = s.checkIns[0] ?? null;
      return {
        "Sıra": idx + 1,
        "Tarih": dateKey,
        "Kurum": s.institution.name,
        "Ad Soyad": s.fullName,
        "Gittiği Okul": s.schoolName || "",
        "Öğrenci No": s.studentNo || "",
        "Oda No": s.roomNo || "",
        "Sınıf / Bölüm": s.grade || "",
        "Durum": ci ? (ci.isLate ? "Geç Giriş" : "Giriş Yaptı") : "Gelmedi",
        "Giriş Saati": ci ? formatIstanbulTime(ci.checkedInAt) : "-",
        "Giriş Yöntemi": ci ? methodLabel(ci.method) : "-",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 6 },
      { wch: 12 },
      { wch: 24 },
      { wch: 24 },
      { wch: 26 },
      { wch: 14 },
      { wch: 10 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Gunluk Yoklama");

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="yurt-giris-raporu-${dateKey}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Export attendance error:", error);
    return NextResponse.json(
      { error: "Excel raporu oluşturulurken hata oluştu." },
      { status: 500 }
    );
  }
}
