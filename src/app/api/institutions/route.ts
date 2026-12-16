import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugifyTr } from "@/lib/slug";
import { getIstanbulDateKey } from "@/lib/time";

const createInstitutionSchema = z.object({
  name: z.string().min(2, "Kurum adı en az 2 karakter olmalıdır.").max(120),
  code: z.string().optional(),
  address: z.string().max(300).optional().nullable(),
  deadlineTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Saat formatı SS:DD olmalıdır (örn. 18:00).")
    .optional()
    .default("18:00"),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    const todayKey = getIstanbulDateKey();

    if (session.role === "INSTITUTION_ADMIN") {
      if (!session.institutionId) {
        return NextResponse.json({ institutions: [] });
      }
      const inst = await prisma.institution.findUnique({
        where: { id: session.institutionId },
        include: {
          _count: {
            select: {
              students: true,
              users: true,
            },
          },
        },
      });
      if (!inst) return NextResponse.json({ institutions: [] });

      const todayCheckIns = await prisma.checkIn.count({
        where: { institutionId: inst.id, dateKey: todayKey },
      });

      return NextResponse.json({
        institutions: [{ ...inst, todayCheckIns }],
      });
    }

    const institutions = await prisma.institution.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            students: true,
            users: true,
          },
        },
      },
    });

    const todayCounts = await prisma.checkIn.groupBy({
      by: ["institutionId"],
      where: { dateKey: todayKey },
      _count: { id: true },
    });

    const countMap = new Map(
      todayCounts.map((c) => [c.institutionId, c._count.id])
    );

    return NextResponse.json({
      institutions: institutions.map((inst) => ({
        ...inst,
        todayCheckIns: countMap.get(inst.id) ?? 0,
      })),
    });
  } catch (error) {
    console.error("GET institutions error:", error);
    return NextResponse.json(
      { error: "Kurumlar listelenirken hata oluştu." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Bu işlem için Sistem Admini yetkisi gereklidir." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = createInstitutionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz kurum verisi." },
        { status: 400 }
      );
    }

    const rawCode = parsed.data.code?.trim() || slugifyTr(parsed.data.name);
    const code = slugifyTr(rawCode) || `kurum-${Date.now()}`;

    const existing = await prisma.institution.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json(
        { error: "Bu kurum kodu zaten kullanılıyor. Farklı bir kod girin." },
        { status: 409 }
      );
    }

    const created = await prisma.institution.create({
      data: {
        name: parsed.data.name.trim(),
        code,
        address: parsed.data.address?.trim() || null,
        deadlineTime: parsed.data.deadlineTime,
        active: true,
      },
    });

    return NextResponse.json({ institution: created }, { status: 201 });
  } catch (error) {
    console.error("POST institution error:", error);
    return NextResponse.json(
      { error: "Kurum oluşturulurken hata oluştu." },
      { status: 500 }
    );
  }
}
