// Creates .env from .env.example on first setup, with a random AUTH_SECRET. Leaves an existing .env alone.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

if (existsSync(".env")) {
  console.log("Using existing .env");
} else {
  const text = readFileSync(".env.example", "utf8").replace(
    /AUTH_SECRET=".*"/,
    `AUTH_SECRET="${randomBytes(32).toString("hex")}"`,
  );
  writeFileSync(".env", text);
  console.log("Created .env from .env.example with a random AUTH_SECRET");
}
