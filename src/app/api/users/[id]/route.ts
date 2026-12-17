import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email("Geçerli bir e-posta adresi girin.").optional(),
  password: z.string().min(6).optional(),
  role: z.enum(["SUPER_ADMIN", "INSTITUTION_ADMIN"]).optional(),
  institutionId: z.string().nullable().optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz veri." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name.trim();
    if (parsed.data.email !== undefined) {
      const nextEmail = parsed.data.email.trim().toLowerCase();
      const duplicate = await prisma.user.findFirst({
        where: { email: nextEmail, NOT: { id } },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: "Bu e-posta adresi başka bir hesapta kullanılıyor." },
          { status: 409 }
        );
      }
      data.email = nextEmail;
    }
    if (parsed.data.active !== undefined) data.active = parsed.data.active;
    if (parsed.data.role !== undefined) {
      data.role = parsed.data.role;
      if (parsed.data.role === "SUPER_ADMIN") {
        data.institutionId = null;
      }
    }
    if (parsed.data.institutionId !== undefined && parsed.data.role !== "SUPER_ADMIN") {
      data.institutionId = parsed.data.institutionId;
    }
    if (parsed.data.password) {
      data.passwordHash = await hashPassword(parsed.data.password);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        institutionId: true,
        institution: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("PATCH user error:", error);
    return NextResponse.json(
      { error: "Yönetici güncellenirken hata oluştu." },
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
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }

    const { id } = await context.params;
    if (id === session.userId) {
      return NextResponse.json(
        { error: "Kendi yönetici hesabınızı silemezsiniz." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE user error:", error);
    return NextResponse.json(
      { error: "Yönetici silinirken hata oluştu." },
      { status: 500 }
    );
  }
}
