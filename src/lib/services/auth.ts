import bcrypt from "bcryptjs";
import { prisma } from "../db";

/** Check an email and password. Returns the user, or null. Same message for wrong email or wrong password. */
export async function verifyCredentials(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  // Compare against a dummy hash when the user does not exist, so timing does not reveal valid emails.
  const hash = user?.passwordHash ?? "$2b$10$A1QqebfhaCbSLyq585JjDuQp84KoRj24rbFfOS6FglAPF8pj5MqqO";
  const ok = await bcrypt.compare(password, hash);
  return ok && user ? user : null;
}
