import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const prisma = new PrismaClient();

function makeToken() {
  return crypto.randomBytes(12).toString("base64url");
}

function getTodayKey(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

async function main() {
  const superAdminPassword = await bcrypt.hash("Admin123!", 10);
  const instAdminPassword = await bcrypt.hash("Kurum123!", 10);

  // 1. Default Super Admin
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

  // 2. Sample Institution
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

  // 3. Sample Institution Admin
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

  // 4. Sample Students (only if institution has no students yet)
  const existingCount = await prisma.student.count({
    where: { institutionId: inst.id },
  });

  if (existingCount === 0) {
    const sampleStudents = [
      { fullName: "Ahmet Yılmaz", studentNo: "2026001", roomNo: "101", grade: "10-A", phone: "0532 111 22 01" },
      { fullName: "Zeynep Kaya", studentNo: "2026002", roomNo: "102", grade: "10-B", phone: "0532 111 22 02" },
      { fullName: "Mehmet Demir", studentNo: "2026003", roomNo: "103", grade: "11-A", phone: "0532 111 22 03" },
      { fullName: "Elif Şahin", studentNo: "2026004", roomNo: "104", grade: "11-B", phone: "0532 111 22 04" },
      { fullName: "Yusuf Çelik", studentNo: "2026005", roomNo: "201", grade: "12-A", phone: "0532 111 22 05" },
      { fullName: "Ayşe Arslan", studentNo: "2026006", roomNo: "202", grade: "12-B", phone: "0532 111 22 06" },
      { fullName: "Emre Koç", studentNo: "2026007", roomNo: "203", grade: "9-A", phone: "0532 111 22 07" },
      { fullName: "Fatma Aydın", studentNo: "2026008", roomNo: "204", grade: "9-B", phone: "0532 111 22 08" },
    ];

    const createdStudents = [];
    for (const s of sampleStudents) {
      const created = await prisma.student.create({
        data: {
          ...s,
          qrToken: makeToken(),
          institutionId: inst.id,
        },
      });
      createdStudents.push(created);
    }

    // Add 2 sample check-ins for today so reports look realistic right away
    const todayKey = getTodayKey();
    await prisma.checkIn.create({
      data: {
        studentId: createdStudents[0].id,
        institutionId: inst.id,
        dateKey: todayKey,
        isLate: false,
        method: "QR_PHONE",
      },
    });
    await prisma.checkIn.create({
      data: {
        studentId: createdStudents[1].id,
        institutionId: inst.id,
        dateKey: todayKey,
        isLate: false,
        method: "QR_KIOSK",
      },
    });
  }

  console.log("Seed tamamlandı!");
  console.log("Sistem Admini: admin@yurtqr.com / Admin123!");
  console.log("Kurum Admini:  kurum@yurtqr.com / Kurum123!");
}

main()
  .catch((e) => {
    console.error("Seed hatası:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
