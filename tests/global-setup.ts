import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

/**
 * Build a fresh, empty test database from the migrations before the tests run.
 * It only ever touches prisma/test.db, never the dev database.
 */
export default function setup() {
  const dir = path.resolve(__dirname, "../prisma");
  for (const f of ["test.db", "test.db-journal"]) rmSync(path.join(dir, f), { force: true });
  execSync("npx prisma migrate deploy", {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: "file:./test.db", PRISMA_HIDE_UPDATE_MESSAGE: "1" },
  });
}
