import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    const institution = session.institutionId
      ? await prisma.institution.findUnique({
          where: { id: session.institutionId },
          select: {
            id: true,
            name: true,
            code: true,
            deadlineTime: true,
            address: true,
            active: true,
          },
        })
      : null;

    const institutions =
      session.role === "SUPER_ADMIN"
        ? await prisma.institution.findMany({
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
              code: true,
              deadlineTime: true,
              active: true,
            },
          })
        : institution
          ? [institution]
          : [];

    return NextResponse.json({
      user: {
        id: session.userId,
        name: session.name,
        email: session.email,
        role: session.role,
        institutionId: session.institutionId,
        institution,
      },
      institutions,
    });
  } catch (error) {
    console.error("Auth me error:", error);
    return NextResponse.json(
      { error: "Oturum bilgisi alınamadı." },
      { status: 500 }
    );
  }
}
