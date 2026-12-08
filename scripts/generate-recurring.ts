/**
 * Creates the next requisition for every recurring series that is due.
 *
 *   npm run generate-recurring                       # run as of today (UTC)
 *   npm run generate-recurring -- --date=2027-01-07  # run as if it were that date
 *
 * Running it more than once for the same date creates nothing new.
 */
import "./load-env";
import { prisma } from "../src/lib/db";
import { parseDay } from "../src/lib/dates";
import { generateRecurring } from "../src/lib/services/recurring";

async function main() {
  const arg = process.argv.slice(2).find((a) => a.startsWith("--date"));
  let runDate = new Date();
  if (arg) {
    const value = arg.includes("=") ? arg.split("=")[1] : process.argv[process.argv.indexOf(arg) + 1];
    const parsed = parseDay(value);
    if (!parsed) {
      console.error(`Invalid --date "${value ?? ""}". Use YYYY-MM-DD, for example --date=2027-01-07.`);
      process.exit(1);
    }
    runDate = parsed;
  }

  const result = await generateRecurring(runDate);
  console.log(`Recurring run for ${result.runDate}`);
  if (result.created.length === 0) console.log("  No requisitions were due. Nothing created.");
  for (const c of result.created)
    console.log(`  Created "${c.title}" (occurrence ${c.occurrence}, due ${c.dueDate}) -> ${c.id}`);
  for (const id of result.completed) console.log(`  Series ${id} reached its end and is now completed.`);
  console.log(`Done: ${result.created.length} created, ${result.completed.length} series completed.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
