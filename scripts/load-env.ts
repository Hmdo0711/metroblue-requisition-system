import path from "node:path";

// Load DATABASE_URL from .env. The Next.js app and the Prisma CLI do this themselves; a plain script does not.
// Imported first by scripts so the variables exist before the Prisma client is created.
try {
  process.loadEnvFile(path.resolve(__dirname, "../.env"));
} catch {
  // No .env file: rely on variables already set in the environment.
}
