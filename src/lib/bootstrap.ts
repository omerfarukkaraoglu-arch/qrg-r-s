import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

let bootstrapPromise: Promise<void> | null = null;
let bootstrapped = false;

async function runBootstrap() {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    bootstrapped = true;
    return;
  }

  const adminEmail = (
    process.env.INITIAL_ADMIN_EMAIL || "admin@yurtqr.com"
  )
    .trim()
    .toLowerCase();
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || "Admin123!";
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "Sistem Yöneticisi",
      email: adminEmail,
      passwordHash,
      role: "SUPER_ADMIN",
      institutionId: null,
      active: true,
    },
  });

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
