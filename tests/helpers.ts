import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Actor } from "@/lib/permissions";
import { createRequisition } from "@/lib/services/requisitions";
import type { CreateRequisitionInput } from "@/lib/validation";

export async function resetDb() {
  await prisma.activityLog.deleteMany();
  await prisma.requisition.deleteMany();
  await prisma.recurringSeries.deleteMany();
  await prisma.user.deleteMany();
}

async function makeUser(name: string, role: Role): Promise<Actor> {
  const u = await prisma.user.create({
    data: { name, email: `${name.toLowerCase().replace(/\s/g, "")}@test.local`, role, passwordHash: "x" },
  });
  return { id: u.id, name: u.name, role: u.role };
}

export async function makeUsers() {
  return {
    admin: await makeUser("Admin One", "ADMIN"),
    admin2: await makeUser("Admin Two", "ADMIN"),
    staffA: await makeUser("Staff A", "STAFF"),
    staffB: await makeUser("Staff B", "STAFF"),
  };
}

export const baseInput: CreateRequisitionInput = {
  title: "Office internet data",
  description: "Monthly data bundle for the office router",
  amount: "25000",
  currency: "NGN",
  category: "OPERATIONS",
  priority: "MEDIUM",
  repeat: "NONE",
};

export function newRequisition(user: Actor, overrides: Partial<CreateRequisitionInput> = {}, today?: Date) {
  return createRequisition(user, { ...baseInput, ...overrides }, today);
}

export const day = (s: string) => new Date(`${s}T00:00:00.000Z`);
