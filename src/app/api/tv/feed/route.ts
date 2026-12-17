import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureBootstrapped } from "@/lib/bootstrap";
import {
  formatIstanbulTime,
  formatTurkishDate,
  getIstanbulDateKey,
} from "@/lib/time";

export async function GET(request: Request) {
  try {
    await ensureBootstrapped();
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code")?.trim() || "";
    const institutionId = searchParams.get("institutionId")?.trim() || "";

    const activeInstitutions = await prisma.institution.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        deadlineTime: true,
      },
    });

    if (activeInstitutions.length === 0) {
      return NextResponse.json(
        { error: "Aktif kurum bulunamadı." },
        { status: 404 }
      );
    }

    const institution =
      (code
        ? activeInstitutions.find((i) => i.code === code)
        : institutionId
          ? activeInstitutions.find((i) => i.id === institutionId)
          : activeInstitutions[0]) ?? activeInstitutions[0];

    const dateKey = getIstanbulDateKey();

    const [totalStudents, todayCheckIns] = await Promise.all([
      prisma.student.count({
        where: {
          institutionId: institution.id,
          active: true,
        },
      }),
      prisma.checkIn.findMany({
        where: {
          institutionId: institution.id,
          dateKey,
        },
        orderBy: { checkedInAt: "desc" },
        include: {
          student: {
            select: {
              fullName: true,
              roomNo: true,
              grade: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      institution,
      institutions: activeInstitutions.map((i) => ({
        id: i.id,
        name: i.name,
        code: i.code,
      })),
      dateKey,
      dateFormatted: formatTurkishDate(dateKey),
      summary: {
        total: totalStudents,
        checkedIn: todayCheckIns.length,
        missing: Math.max(0, totalStudents - todayCheckIns.length),
      },
      checkIns: todayCheckIns.map((ci) => ({
        id: ci.id,
        fullName: ci.student.fullName,
        roomNo: ci.student.roomNo,
        grade: ci.student.grade,
        checkedInAt: ci.checkedInAt.toISOString(),
        timeFormatted: formatIstanbulTime(ci.checkedInAt),
        isLate: ci.isLate,
        method: ci.method,
      })),
    });
  } catch (error) {
    console.error("TV feed error:", error);
    return NextResponse.json(
      { error: "Canlı ekran verisi alınamadı." },
      { status: 500 }
    );
  }
}
