import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
    const existing = await prisma.checkIn.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Giriş kaydı bulunamadı." },
        { status: 404 }
      );
    }

    if (
      session.role === "INSTITUTION_ADMIN" &&
      existing.institutionId !== session.institutionId
    ) {
      return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 403 });
    }

    await prisma.checkIn.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE attendance error:", error);
    return NextResponse.json(
      { error: "Giriş kaydı silinirken hata oluştu." },
      { status: 500 }
    );
  }
}
