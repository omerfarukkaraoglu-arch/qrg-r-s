import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, resolveInstitutionId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  formatIstanbulTime,
  formatTurkishDate,
  getIstanbulDateKey,
  isAfterDeadline,
} from "@/lib/time";

const manualCheckInSchema = z.object({
  studentId: z.string().min(1),
  dateKey: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  note: z.string().max(200).optional().nullable(),
});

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

    if (session.role === "INSTITUTION_ADMIN" && !institutionId) {
      return NextResponse.json({
        dateKey,
        dateFormatted: formatTurkishDate(dateKey),
        summary: { total: 0, checkedIn: 0, missing: 0, late: 0 },
        records: [],
      });
    }

    const students = await prisma.student.findMany({
      where: {
        active: true,
        ...(institutionId ? { institutionId } : {}),
      },
      orderBy: { fullName: "asc" },
      include: {
        institution: {
          select: { id: true, name: true, deadlineTime: true },
        },
        checkIns: {
          where: { dateKey },
          take: 1,
        },
      },
    });

    let checkedIn = 0;
    let late = 0;

    const records = students.map((s) => {
      const ci = s.checkIns[0] ?? null;
      if (ci) {
        checkedIn++;
        if (ci.isLate) late++;
      }
      return {
        studentId: s.id,
        fullName: s.fullName,
        schoolName: s.schoolName,
        studentNo: s.studentNo,
        roomNo: s.roomNo,
        grade: s.grade,
        phone: s.phone,
        institutionId: s.institutionId,
        institutionName: s.institution.name,
        deadlineTime: s.institution.deadlineTime,
        status: ci ? (ci.isLate ? "LATE" : "PRESENT") : "MISSING",
        checkIn: ci
          ? {
              id: ci.id,
              checkedInAt: ci.checkedInAt.toISOString(),
              timeFormatted: formatIstanbulTime(ci.checkedInAt),
              isLate: ci.isLate,
              method: ci.method,
              note: ci.note,
            }
          : null,
      };
    });

    // Sort: checked-in most recent first? Better: alphabetical by default, UI can filter/sort
    const total = students.length;
    const missing = total - checkedIn;

    return NextResponse.json({
      dateKey,
      dateFormatted: formatTurkishDate(dateKey),
      summary: { total, checkedIn, missing, late },
      records,
    });
  } catch (error) {
    console.error("GET attendance error:", error);
    return NextResponse.json(
      { error: "Yoklama raporu yüklenirken hata oluştu." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = manualCheckInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Geçersiz manuel giriş isteği." },
        { status: 400 }
      );
    }

    const student = await prisma.student.findUnique({
      where: { id: parsed.data.studentId },
      include: {
        institution: { select: { id: true, deadlineTime: true } },
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
    }

    if (
      session.role === "INSTITUTION_ADMIN" &&
      student.institutionId !== session.institutionId
    ) {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }

    const now = new Date();
    const dateKey = parsed.data.dateKey || getIstanbulDateKey(now);

    const existing = await prisma.checkIn.findUnique({
      where: {
        studentId_dateKey: {
          studentId: student.id,
          dateKey,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Bu öğrenci için seçili tarihte giriş kaydı zaten mevcut." },
        { status: 409 }
      );
    }

    const isToday = dateKey === getIstanbulDateKey(now);
    const late = isToday
      ? isAfterDeadline(now, student.institution.deadlineTime)
      : false;

    const created = await prisma.checkIn.create({
      data: {
        studentId: student.id,
        institutionId: student.institutionId,
        dateKey,
        checkedInAt: now,
        isLate: late,
        method: "MANUAL",
        note: parsed.data.note?.trim() || `Yönetici (${session.name}) tarafından eklendi`,
      },
    });

    return NextResponse.json({
      checkIn: {
        id: created.id,
        checkedInAt: created.checkedInAt.toISOString(),
        timeFormatted: formatIstanbulTime(created.checkedInAt),
        isLate: created.isLate,
        method: created.method,
      },
    });
  } catch (error) {
    console.error("POST manual attendance error:", error);
    return NextResponse.json(
      { error: "Manuel giriş kaydedilirken hata oluştu." },
      { status: 500 }
    );
  }
}
