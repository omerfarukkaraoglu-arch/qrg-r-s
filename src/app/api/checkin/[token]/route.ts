import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  formatIstanbulTime,
  formatTurkishDate,
  getIstanbulDateKey,
  isAfterDeadline,
} from "@/lib/time";

const postCheckInSchema = z
  .object({
    method: z.enum(["QR_PHONE", "QR_KIOSK"]).optional().default("QR_PHONE"),
  })
  .optional();

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cleanToken = decodeURIComponent(token).trim();

    if (!cleanToken) {
      return NextResponse.json(
        { error: "Geçersiz QR kodu." },
        { status: 400 }
      );
    }

    const student = await prisma.student.findUnique({
      where: { qrToken: cleanToken },
      include: {
        institution: {
          select: {
            id: true,
            name: true,
            deadlineTime: true,
            active: true,
          },
        },
      },
    });

    if (!student || !student.active || !student.institution.active) {
      return NextResponse.json(
        { error: "Bu QR koduna ait aktif bir öğrenci kaydı bulunamadı." },
        { status: 404 }
      );
    }

    const dateKey = getIstanbulDateKey();
    const existingCheckIn = await prisma.checkIn.findUnique({
      where: {
        studentId_dateKey: {
          studentId: student.id,
          dateKey,
        },
      },
    });

    return NextResponse.json({
      student: {
        id: student.id,
        fullName: student.fullName,
        studentNo: student.studentNo,
        roomNo: student.roomNo,
        grade: student.grade,
        institutionName: student.institution.name,
        deadlineTime: student.institution.deadlineTime,
      },
      dateKey,
      dateFormatted: formatTurkishDate(dateKey),
      checkedIn: Boolean(existingCheckIn),
      checkIn: existingCheckIn
        ? {
            id: existingCheckIn.id,
            checkedInAt: existingCheckIn.checkedInAt.toISOString(),
            timeFormatted: formatIstanbulTime(existingCheckIn.checkedInAt),
            isLate: existingCheckIn.isLate,
            method: existingCheckIn.method,
          }
        : null,
    });
  } catch (error) {
    console.error("GET checkin error:", error);
    return NextResponse.json(
      { error: "Öğrenci bilgisi sorgulanırken hata oluştu." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cleanToken = decodeURIComponent(token).trim();

    let method: "QR_PHONE" | "QR_KIOSK" = "QR_PHONE";
    try {
      const body = await request.json();
      const parsed = postCheckInSchema.safeParse(body);
      if (parsed.success && parsed.data?.method) {
        method = parsed.data.method;
      }
    } catch {
      // Empty body defaults to QR_PHONE
    }

    const student = await prisma.student.findUnique({
      where: { qrToken: cleanToken },
      include: {
        institution: {
          select: {
            id: true,
            name: true,
            deadlineTime: true,
            active: true,
          },
        },
      },
    });

    if (!student || !student.active || !student.institution.active) {
      return NextResponse.json(
        { error: "Bu QR koduna ait aktif bir öğrenci kaydı bulunamadı." },
        { status: 404 }
      );
    }

    const now = new Date();
    const dateKey = getIstanbulDateKey(now);

    const existing = await prisma.checkIn.findUnique({
      where: {
        studentId_dateKey: {
          studentId: student.id,
          dateKey,
        },
      },
    });

    if (existing) {
      return NextResponse.json({
        alreadyCheckedIn: true,
        message: "Bugün için yurda giriş kaydınız zaten alınmış.",
        student: {
          id: student.id,
          fullName: student.fullName,
          studentNo: student.studentNo,
          roomNo: student.roomNo,
          grade: student.grade,
          institutionName: student.institution.name,
        },
        dateKey,
        dateFormatted: formatTurkishDate(dateKey),
        checkIn: {
          id: existing.id,
          checkedInAt: existing.checkedInAt.toISOString(),
          timeFormatted: formatIstanbulTime(existing.checkedInAt),
          isLate: existing.isLate,
          method: existing.method,
        },
      });
    }

    const late = isAfterDeadline(now, student.institution.deadlineTime);

    try {
      const created = await prisma.checkIn.create({
        data: {
          studentId: student.id,
          institutionId: student.institutionId,
          dateKey,
          checkedInAt: now,
          isLate: late,
          method,
        },
      });

      return NextResponse.json({
        alreadyCheckedIn: false,
        message: "Yurda giriş yaptı",
        student: {
          id: student.id,
          fullName: student.fullName,
          studentNo: student.studentNo,
          roomNo: student.roomNo,
          grade: student.grade,
          institutionName: student.institution.name,
        },
        dateKey,
        dateFormatted: formatTurkishDate(dateKey),
        checkIn: {
          id: created.id,
          checkedInAt: created.checkedInAt.toISOString(),
          timeFormatted: formatIstanbulTime(created.checkedInAt),
          isLate: created.isLate,
          method: created.method,
        },
      });
    } catch (err: unknown) {
      // Handle race condition on unique(studentId, dateKey)
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2002"
      ) {
        const raceExisting = await prisma.checkIn.findUnique({
          where: {
            studentId_dateKey: {
              studentId: student.id,
              dateKey,
            },
          },
        });
        if (raceExisting) {
          return NextResponse.json({
            alreadyCheckedIn: true,
            message: "Bugün için yurda giriş kaydınız zaten alınmış.",
            student: {
              id: student.id,
              fullName: student.fullName,
              studentNo: student.studentNo,
              roomNo: student.roomNo,
              grade: student.grade,
              institutionName: student.institution.name,
            },
            dateKey,
            dateFormatted: formatTurkishDate(dateKey),
            checkIn: {
              id: raceExisting.id,
              checkedInAt: raceExisting.checkedInAt.toISOString(),
              timeFormatted: formatIstanbulTime(raceExisting.checkedInAt),
              isLate: raceExisting.isLate,
              method: raceExisting.method,
            },
          });
        }
      }
      throw err;
    }
  } catch (error) {
    console.error("POST checkin error:", error);
    return NextResponse.json(
      { error: "Giriş kaydedilirken bir hata oluştu." },
      { status: 500 }
    );
  }
}
