import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "./prisma";

let bootstrapPromise: Promise<void> | null = null;
let bootstrapped = false;

function makeToken() {
  return crypto.randomBytes(12).toString("base64url");
}

async function runBootstrap() {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    bootstrapped = true;
    return;
  }

  const superAdminPassword = await bcrypt.hash("Admin123!", 10);
  const instAdminPassword = await bcrypt.hash("Kurum123!", 10);

  await prisma.user.upsert({
    where: { email: "admin@yurtqr.com" },
    update: {},
    create: {
      name: "Sistem Yöneticisi",
      email: "admin@yurtqr.com",
      passwordHash: superAdminPassword,
      role: "SUPER_ADMIN",
      institutionId: null,
      active: true,
    },
  });

  const inst = await prisma.institution.upsert({
    where: { code: "ataturk-yurdu" },
    update: {},
    create: {
      name: "Atatürk Öğrenci Yurdu",
      code: "ataturk-yurdu",
      address: "Merkez Mah. Yurt Sok. No:12",
      deadlineTime: "18:00",
      active: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "kurum@yurtqr.com" },
    update: {},
    create: {
      name: "Yurt Müdürü",
      email: "kurum@yurtqr.com",
      passwordHash: instAdminPassword,
      role: "INSTITUTION_ADMIN",
      institutionId: inst.id,
      active: true,
    },
  });

  const studentCount = await prisma.student.count({
    where: { institutionId: inst.id },
  });

  if (studentCount === 0) {
    const sampleStudents = [
      { fullName: "Ahmet Yılmaz", studentNo: "2026001", roomNo: "101", grade: "10-A" },
      { fullName: "Zeynep Kaya", studentNo: "2026002", roomNo: "102", grade: "10-B" },
      { fullName: "Mehmet Demir", studentNo: "2026003", roomNo: "103", grade: "11-A" },
      { fullName: "Elif Şahin", studentNo: "2026004", roomNo: "104", grade: "11-B" },
    ];

    for (const s of sampleStudents) {
      await prisma.student.create({
        data: {
          ...s,
          qrToken: makeToken(),
          institutionId: inst.id,
          active: true,
        },
      });
    }
  }

  bootstrapped = true;
}

export async function ensureBootstrapped(): Promise<void> {
  if (bootstrapped) return;
  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap().finally(() => {
      bootstrapPromise = null;
    });
  }
  await bootstrapPromise;
}
