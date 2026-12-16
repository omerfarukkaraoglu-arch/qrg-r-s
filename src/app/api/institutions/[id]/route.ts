import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateInstitutionSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  address: z.string().max(300).optional().nullable(),
  deadlineTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Saat formatı SS:DD olmalıdır (örn. 18:00).")
    .optional(),
  active: z.boolean().optional(),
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
    const isSuper = session.role === "SUPER_ADMIN";
    const isOwnInst =
      session.role === "INSTITUTION_ADMIN" && session.institutionId === id;

    if (!isSuper && !isOwnInst) {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }

    const body = await request.json();
    const parsed = updateInstitutionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz veri." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.address !== undefined) {
      data.address = parsed.data.address?.trim() || null;
    }
    if (parsed.data.deadlineTime !== undefined) {
      data.deadlineTime = parsed.data.deadlineTime;
    }
    if (isSuper) {
      if (parsed.data.name !== undefined) data.name = parsed.data.name.trim();
      if (parsed.data.active !== undefined) data.active = parsed.data.active;
    }

    const updated = await prisma.institution.update({
      where: { id },
      data,
    });

    return NextResponse.json({ institution: updated });
  } catch (error) {
    console.error("PATCH institution error:", error);
    return NextResponse.json(
      { error: "Kurum güncellenirken hata oluştu." },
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
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Bu işlem için Sistem Admini yetkisi gereklidir." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    await prisma.institution.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE institution error:", error);
    return NextResponse.json(
      { error: "Kurum silinirken hata oluştu." },
      { status: 500 }
    );
  }
}
