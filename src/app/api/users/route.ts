import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createUserSchema = z.object({
  name: z.string().min(2, "Ad Soyad en az 2 karakter olmalıdır.").max(100),
  email: z.string().email("Geçerli bir e-posta adresi girin."),
  password: z.string().min(6, "Şifre en az 6 karakter olmalıdır."),
  role: z.enum(["SUPER_ADMIN", "INSTITUTION_ADMIN"]),
  institutionId: z.string().nullable().optional(),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Bu sayfa sadece Sistem Admini içindir." },
        { status: 403 }
      );
    }

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        institutionId: true,
        createdAt: true,
        institution: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error("GET users error:", error);
    return NextResponse.json(
      { error: "Yöneticiler listelenirken hata oluştu." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Bu işlem sadece Sistem Admini içindir." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Geçersiz yönetici bilgisi." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Bu e-posta adresi zaten kayıtlı." },
        { status: 409 }
      );
    }

    if (
      parsed.data.role === "INSTITUTION_ADMIN" &&
      !parsed.data.institutionId
    ) {
      return NextResponse.json(
        { error: "Kurum Admini için bir kurum seçmelisiniz." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const created = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role: parsed.data.role,
        institutionId:
          parsed.data.role === "SUPER_ADMIN"
            ? null
            : parsed.data.institutionId || null,
        active: true,
      },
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

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("POST user error:", error);
    return NextResponse.json(
      { error: "Yönetici oluşturulurken hata oluştu." },
      { status: 500 }
    );
  }
}
