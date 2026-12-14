# MetroBlue Requisition Management System

Staff raise requisitions for money or items, admins review them, and requisitions that repeat
(weekly, monthly or quarterly) are created automatically by a command you can run on its own.

Built with Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Prisma 6 and SQLite. No paid services.

## Setup on a clean computer

You need **Node.js 20.12 or later** (Node 22 LTS recommended) and npm. Nothing else: the database is a
SQLite file that Prisma creates for you.

```bash
# 1. Install dependencies
npm install

# 2. Create the .env file, the database and the four seeded accounts
npm run setup
#    (creates .env from .env.example with a random AUTH_SECRET if .env does not exist yet)

# 3. Start the app
npm run dev                   # http://localhost:3000
```

For a production build instead of step 3: `npm run build && npm start`.

## Seeded logins

| Role  | Name       | Email                   | Password    |
| ----- | ---------- | ----------------------- | ----------- |
| Admin | Admin 1    | `admin@metroblue.test`  | `Admin123!` |
| Admin | Admin 2    | `admin2@metroblue.test` | `Admin123!` |
| Staff | Sam Staff  | `sam@metroblue.test`    | `Staff123!` |
| Staff | John Staff | `john@metroblue.test`   | `Staff123!` |

Two admins are seeded so that an admin's own requisition can be reviewed: nobody can approve, reject
or review their own, so a requisition raised by Admin 1 is handled by Admin 2, and the other way round.

Passwords are stored as bcrypt hashes. Running `npm run setup` again is safe: it resets these four
accounts' passwords and leaves other data alone.

## Running the recurring job

```bash
npm run generate-recurring                         # create everything due today (UTC)
npm run generate-recurring -- --date=2027-01-07    # run as if today were 7 January 2027
```

- It creates the next requisition for every active series that is due, as **Pending**, linked to the
  original. Missed occurrences are caught up in one run.
- Running it more than once for the same date creates nothing new. Each occurrence is claimed in the same
  transaction that creates it, and the database has a unique constraint on (series, occurrence number), so
  even two runs at the same moment cannot create duplicates.
- In production you would schedule it once a day, for example with cron:
  `5 0 * * * cd /path/to/app && npm run generate-recurring >> recurring.log 2>&1`

`--date` exists because a monthly series created today is not due for a month. It lets you see the next
copy appear without changing the computer's clock (this is how demo check 3 is run, see below).

## Tests

```bash
npm test
```

21 Vitest tests in `tests/` run against a separate database (`prisma/test.db`, rebuilt on every run):

- **Status rules** (`status-rules.test.ts`): new requisitions start Pending; allowed transitions record who,
  when, from, to and the note; Pending can go straight to Approved; Approved and Rejected are final (no
  status change, no edit); Under Review cannot go back; edits are logged with old and new values.
- **Permissions** (`permissions.test.ts`): staff cannot change any status; an admin cannot approve,
  reject or review their own requisition; staff see only their own in the list, cards and detail; only the
  owner edits; only admins delete.
- **Recurring job** (`recurring.test.ts`): next copy is created on its due date as Pending and linked;
  running twice (and two runs at once) creates no duplicates; stopping creates nothing more and leaves
  existing requisitions unchanged; paused series create nothing and resuming skips the paused dates;
  others' series cannot be stopped; series end after their repeat count or end date; month-end dates clamp
  (31 Jan → 28 Feb → 31 Mar); invalid repeat settings are rejected.
- **List and export** (`list-export.test.ts`): CSV has every filtered row across all pages, in the list's
  sort order, with readable labels; status and date filters match between list and export; CSV escaping.

`npm run typecheck` runs the TypeScript compiler.

## Walking through the five demo checks

1. Sign in as **sam@metroblue.test**, click **New requisition**, fill it in and save: it shows **Pending**.
   Sign out, sign in as **admin@metroblue.test**, open it, choose **Approved**, write a note and click
   **Update status**. The **Activity** timeline shows Sam's "created" and Admin 1's "changed status from
   Pending to Approved" with the note, each with the time.
2. As Sam, the list shows only Sam's requisitions, and there are no status controls. Opening one of
   John's requisitions by URL shows "Not found". (The server enforces this, not only the screen.)
3. As Sam, create a requisition with **Repeat: Monthly**, ending after e.g. 6 repeats. Then run
   `npm run generate-recurring -- --date=<one month from today>`, for example `--date=2027-01-07` if you
   created it on 7 December 2026. Refresh: the new copy appears with a **↻ Recurring** badge; click the badge
   or **View series** to see it linked to the original. Run the same command again: "Nothing created".
4. On the **Series** page click **Stop series** and confirm. Run the command again with any later date: nothing
   is created, and the existing requisitions are unchanged.
5. On the list, search, filter by status or dates, sort by any column, change the page size, then click
   **Export CSV**. The file has every matching row (not just the current page) in the same order, with labels
   such as "Under Review", "Procurement" and "Urgent".

## How it works

| Area | Where |
| --- | --- |
| Data model | `prisma/schema.prisma`: User, Requisition, RecurringSeries, ActivityLog |
| Status rules and permissions | `src/lib/permissions.ts`, `src/lib/services/requisitions.ts` (`changeStatus` is the one gate for every status change) |
| List filters, sorting and paging | `src/lib/services/query.ts`: one `buildRequisitionQuery` used by both the list page and the CSV export |
| Recurring series and the job | `src/lib/services/recurring.ts`, `scripts/generate-recurring.ts` |
| Login and sessions | `src/lib/services/auth.ts`, `src/lib/session.ts` (bcrypt + signed HTTP-only cookie) |
| Pages | `src/app/(app)/requisitions`, `src/app/(app)/series/[id]`, `src/app/login` |
| CSV export | `src/app/api/requisitions/export/route.ts`, `src/lib/csv.ts` |

### Rules as built

- **Roles.** Staff create requisitions, see only their own, and edit their own while Pending or Under
  Review. Admins see everyone's, mark Under Review, approve or reject with a required note, and delete.
  Admins can also raise their own requisitions, but nobody can review, approve or reject their own; another
  admin must.
- **Status flow.** Pending → Under Review, Approved or Rejected; Under Review → Approved or Rejected.
  Approved and Rejected are final: no edits, no further changes.
- **Activity log.** Every create, edit (with old and new values) and status change (with the note) is
  written in the same database transaction as the change. Pausing, resuming and stopping a series are
  logged on the original requisition. Copies made by the job show "System (recurring schedule)".
- **Recurring series.** The requisition you create is the original (occurrence 0). Copy *k* is due on the
  original's date plus *k* weeks, months or quarters, always worked out from the original's date so
  month ends stay month ends. "Number of repeats" counts copies after the original. An end date includes
  copies due on that day. Copies use the original's current details, so editing the original while it is
  still open changes future copies. Pausing skips the dates missed while paused. Stopping is permanent
  and changes only the series, never existing requisitions.
- **Delete** is a soft delete: the row is hidden everywhere but kept, so history and series stay intact.
- **Summary cards** show overall totals for what you can see (staff: their own), not the current filters.
  Click a card to filter the table by that status.
- **Dates** are stored and shown in UTC. The date-range filter uses the created date and includes both
  end days.
- **Search** matches title and description, case-insensitive.

See `HANDOVER.md` for assumptions to confirm and ideas left out of scope.
