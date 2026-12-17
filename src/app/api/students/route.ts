import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, resolveInstitutionId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQrToken } from "@/lib/qr";
import { formatIstanbulTime, getIstanbulDateKey } from "@/lib/time";

const createStudentSchema = z.object({
  fullName: z.string().min(2, "Öğrenci adı soyadı en az 2 karakter olmalıdır.").max(120),
  schoolName: z.string().max(120).optional().nullable(),
  studentNo: z.string().max(40).optional().nullable(),
  roomNo: z.string().max(40).optional().nullable(),
  grade: z.string().max(40).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  institutionId: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestedInstId = searchParams.get("institutionId");
    const search = searchParams.get("search")?.trim() || "";
    const activeOnly = searchParams.get("activeOnly") === "true";

    const institutionId = resolveInstitutionId(session, requestedInstId);
    if (session.role === "INSTITUTION_ADMIN" && !institutionId) {
      return NextResponse.json({ students: [] });
    }

    const todayKey = getIstanbulDateKey();

    const students = await prisma.student.findMany({
      where: {
        ...(institutionId ? { institutionId } : {}),
        ...(activeOnly ? { active: true } : {}),
      },
      orderBy: [{ fullName: "asc" }],
      include: {
        institution: { select: { id: true, name: true } },
        checkIns: {
          where: { dateKey: todayKey },
          take: 1,
        },
      },
    });

    const filtered = search
      ? students.filter((s) => {
          const q = search.toLocaleLowerCase("tr-TR");
          return (
            s.fullName.toLocaleLowerCase("tr-TR").includes(q) ||
            (s.schoolName || "").toLocaleLowerCase("tr-TR").includes(q) ||
            (s.studentNo || "").toLocaleLowerCase("tr-TR").includes(q) ||
            (s.roomNo || "").toLocaleLowerCase("tr-TR").includes(q) ||
            (s.grade || "").toLocaleLowerCase("tr-TR").includes(q)
          );
        })
      : students;

    return NextResponse.json({
      dateKey: todayKey,
      students: filtered.map((s) => {
        const todayCheckIn = s.checkIns[0] ?? null;
        return {
          id: s.id,
          fullName: s.fullName,
          schoolName: s.schoolName,
          studentNo: s.studentNo,
          roomNo: s.roomNo,
          grade: s.grade,
          phone: s.phone,
          qrToken: s.qrToken,
          active: s.active,
          institutionId: s.institutionId,
          institutionName: s.institution.name,
          createdAt: s.createdAt.toISOString(),
          todayCheckIn: todayCheckIn
            ? {
                id: todayCheckIn.id,
                checkedInAt: todayCheckIn.checkedInAt.toISOString(),
                timeFormatted: formatIstanbulTime(todayCheckIn.checkedInAt),
                isLate: todayCheckIn.isLate,
                method: todayCheckIn.method,
              }
            : null,
        };
      }),
    });
  } catch (error) {
    console.error("GET students error:", error);
    return NextResponse.json(
      { error: "Öğrenciler listelenirken hata oluştu." },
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
    const parsed = createStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz öğrenci bilgisi." },
        { status: 400 }
      );
    }

    const institutionId = resolveInstitutionId(
      session,
      parsed.data.institutionId
    );
    if (!institutionId) {
      return NextResponse.json(
        { error: "Öğrenci eklemek için bir kurum seçmelisiniz." },
        { status: 400 }
      );
    }

    const created = await prisma.student.create({
      data: {
        fullName: parsed.data.fullName.trim(),
        schoolName: parsed.data.schoolName?.trim() || null,
        studentNo: parsed.data.studentNo?.trim() || null,
        roomNo: parsed.data.roomNo?.trim() || null,
        grade: parsed.data.grade?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        qrToken: generateQrToken(),
        institutionId,
        active: true,
      },
      include: {
        institution: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(
      {
        student: {
          ...created,
          institutionName: created.institution.name,
          todayCheckIn: null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST student error:", error);
    return NextResponse.json(
      { error: "Öğrenci eklenirken hata oluştu." },
      { status: 500 }
    );
  }
}
