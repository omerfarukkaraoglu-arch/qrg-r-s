import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "yurt_qr_session";

export type UserRole = "SUPER_ADMIN" | "INSTITUTION_ADMIN";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  institutionId: string | null;
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "yurt-qr-giris-default-dev-secret-change-me";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "SUPER_ADMIN" && payload.role !== "INSTITUTION_ADMIN")
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      institutionId:
        typeof payload.institutionId === "string"
          ? payload.institutionId
          : null,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  const user = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      institutionId: true,
      active: true,
    },
  });

  if (!user || !user.active) return null;

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    institutionId: user.institutionId,
  };
}

export function resolveInstitutionId(
  session: SessionPayload,
  requestedInstitutionId?: string | null
): string | null {
  if (session.role === "INSTITUTION_ADMIN") {
    return session.institutionId;
  }
  if (requestedInstitutionId && requestedInstitutionId !== "all") {
    return requestedInstitutionId;
  }
  return null;
}
