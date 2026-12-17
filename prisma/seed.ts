import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (
    process.env.INITIAL_ADMIN_EMAIL || "admin@yurtqr.com"
  )
    .trim()
    .toLowerCase();
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || "Admin123!";
  const superAdminPassword = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "Sistem Yöneticisi",
      email: adminEmail,
      passwordHash: superAdminPassword,
      role: "SUPER_ADMIN",
      institutionId: null,
      active: true,
    },
  });

  console.log("İlk kurulum tamamlandı!");
  console.log(`Sistem Admini: ${adminEmail}`);
}

main()
  .catch((e) => {
    console.error("Seed hatası:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
