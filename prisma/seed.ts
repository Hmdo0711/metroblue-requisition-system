import bcrypt from "bcryptjs";
import { PrismaClient, type Role } from "@prisma/client";

const prisma = new PrismaClient();

const users: { name: string; email: string; password: string; role: Role }[] = [
  { name: "Admin 1", email: "admin@metroblue.test", password: "Admin123!", role: "ADMIN" },
  { name: "Admin 2", email: "admin2@metroblue.test", password: "Admin123!", role: "ADMIN" },
  { name: "Sam Staff", email: "sam@metroblue.test", password: "Staff123!", role: "STAFF" },
  { name: "John Staff", email: "john@metroblue.test", password: "Staff123!", role: "STAFF" },
];

async function main() {
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, passwordHash },
      create: { name: u.name, email: u.email, role: u.role, passwordHash },
    });
    console.log(`Seeded ${u.role.toLowerCase()} ${u.email} / ${u.password}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
