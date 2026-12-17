import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateQrToken } from "@/lib/qr";

const updateStudentSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  schoolName: z.string().max(120).optional().nullable(),
  studentNo: z.string().max(40).optional().nullable(),
  roomNo: z.string().max(40).optional().nullable(),
  grade: z.string().max(40).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  active: z.boolean().optional(),
  regenerateQr: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.student.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
    }

    if (
      session.role === "INSTITUTION_ADMIN" &&
      existing.institutionId !== session.institutionId
    ) {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }

    const body = await request.json();
    const parsed = updateStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz veri." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.fullName !== undefined) {
      data.fullName = parsed.data.fullName.trim();
    }
    if (parsed.data.schoolName !== undefined) {
      data.schoolName = parsed.data.schoolName?.trim() || null;
    }
    if (parsed.data.studentNo !== undefined) {
      data.studentNo = parsed.data.studentNo?.trim() || null;
    }
    if (parsed.data.roomNo !== undefined) {
      data.roomNo = parsed.data.roomNo?.trim() || null;
    }
    if (parsed.data.grade !== undefined) {
      data.grade = parsed.data.grade?.trim() || null;
    }
    if (parsed.data.phone !== undefined) {
      data.phone = parsed.data.phone?.trim() || null;
    }
    if (parsed.data.active !== undefined) {
      data.active = parsed.data.active;
    }
    if (parsed.data.regenerateQr) {
      data.qrToken = generateQrToken();
    }

    const updated = await prisma.student.update({
      where: { id },
      data,
    });

    return NextResponse.json({ student: updated });
  } catch (error) {
    console.error("PATCH student error:", error);
    return NextResponse.json(
      { error: "Öğrenci güncellenirken hata oluştu." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.student.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
    }

    if (
      session.role === "INSTITUTION_ADMIN" &&
      existing.institutionId !== session.institutionId
    ) {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }

    await prisma.student.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE student error:", error);
    return NextResponse.json(
      { error: "Öğrenci silinirken hata oluştu." },
      { status: 500 }
    );
  }
}
