# CoverLine

CoverLine is a smart roster management system for D2C operations teams running **Customer Support (CS)**, **Abandoned Cart Conversions (ACC)**, **Retention**, and **NDR** across multiple brands.

Its core promise: **no brand goes uncovered without the manager knowing in advance.**

## Tech Stack

- **App:** Next.js 16 (App Router), TypeScript
- **Styling:** Tailwind CSS v4 (warm pastel/beige/neutral editorial theme with `Fraunces`, `Plus Jakarta Sans`, and `JetBrains Mono`)
- **Database:** Supabase (Postgres) via server-only API routes with paginated reads (`.range()`), plus an automatic local JSON fallback (`.data/coverline-store.json`) when Supabase keys are omitted
- **Tests:** Vitest (19/19 passing)
- **Export:** CSV

No login is required. A header switch chooses between **Operations manager** and each **Pod lead** (which filters every screen to that pod).

## Navigation (4 Screens)

- **Plan (`/`):** 4-step monthly workflow (**Check setup → Generate → Fix problems → Publish**), single next-action button, Today summary drawer, grouped problem cards with up to 3 validated rescue fixes + Undo, transit-map coverage lines grouped by pod, inline brand details with handover notes, and publish gate.
- **Roster (`/roster`):** Company, Pod, Process, and Employee views. Normal working days render as a quiet dot (`·`) while exceptions stand out (`B` cover, `O` off, `H` holiday, `L` leave, `C` comp-off). Click any day to see why it was scheduled, preview manual edits, lock cells, or export CSV.
- **Changes (`/changes`):** Avatar card stream for leave requests with week-scoped impact preview and copyable change messages, a vertical activity timeline, plus a **"What if someone is away"** absence drill, fragility scores, and cross-training advisor.
- **Team and rules (`/team-and-rules`):** Editorial card grids for Brands and Employees, plus full add/edit/delete for Processes, Assignments, Pods, Overrides, Holidays, Leave, and Unavailability in centered pop-up modals.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Run `supabase/schema.sql` once in the Supabase **SQL Editor**, then add your credentials from **Settings → API** to `.env.local`:
   ```env
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```
   The service role key is read only inside server code (`src/lib/data/store.ts`) and never reaches the browser.
4. Start the dev server and click **Reset demo** once to seed January 2027 data into Supabase:
   ```bash
   npm run dev
   ```
5. Run checks:
   ```bash
   npx tsc --noEmit
   npm test
   npm run build
   ```

## Folder Structure

```text
src/
  app/
    api/               Server-only REST endpoints (data, entities, reset, rosters, leave impact)
    changes/           Changes route (leave, history, absence drill)
    roster/            Roster grid route
    team-and-rules/    Team and rules setup route
    page.tsx           Plan (home) route
    globals.css        Design tokens, patterns, and micro-animations
    layout.tsx         Fonts and app shell provider
  components/          Shared AppShell, CoverLineProvider, useActiveRoster
  features/            plan/  roster/  changes/  brands/  setup/
  lib/
    data/              types.ts, seed.ts, validation.ts, store.ts, seed.test.ts
    scheduler/         Pure engine, validator, risk radar, changes, insights, dates, engine.test.ts
supabase/
  schema.sql           13-table Postgres schema
```

## Rules & Assumptions

**Hard rules (never broken silently):**
- `GAP`: A required brand process has nobody assigned.
- `UNDERSTAFFED`: Fewer people than `min_staff`.
- `ON_LEAVE`: A duty is assigned to someone on approved leave, holiday, comp-off, or weekly off.
- `OVER_CAPACITY`: Duty hours exceed daily capacity.
- `SHIFT_MISMATCH`: Shift window does not fully cover the process window.
- `NO_SKILL`: Employee lacks the required process skill.
- `NO_REST`: More than 6 consecutive working days (checked across month boundaries and partial weeks).
- `OFFS_SHORT`: Fewer weekly offs than required in a full Monday–Sunday week.

**Soft rules (warnings):** preferred off day missed, uneven Sunday or holiday work, backup changed often.

**Comp-off:** Working on a public holiday, or on a weekly off with manager approval, earns one comp-off. Approved extra work does not count as `OFFS_SHORT`, though `NO_REST` still applies.

**January 2027 seed highlights:**
- 4 pods, 32 employees, 25 brands (20 single-owner + 5 shared), 2 holidays (`1 Jan`, `26 Jan`).
- Each single-owner brand uses at most `4.0h` of its owner's `8.0h` daily capacity, leaving room to cover a paired brand.
- Intentional cases: **Kaveri Craft (`Tamil CS`)** has a trained backup for normal days but both trained staff are on approved leave on `26 Jan`; **Mallow Kids** is the single no-backup example; **Kettle & Kin** has a pending leave request on `16 Jan` for the demo change flow.

## Approach Note (8 Questions)

1. **How are employees, brands, processes, pods and relationships modelled?**
   The brand calendar (`brand_processes`) and each person's schedule (`roster_days`) stay strictly separate. `pods` group employees and brands; `assignments` link employees to specific `brand_processes` with a `primary` or `backup` role and priority; `coverage_overrides`, `holidays`, `unavailability`, and `leaves` layer exceptions on top. All 13 tables live in `supabase/schema.sql` and `src/lib/data/types.ts`.

2. **How is a roster generated and checked?**
   `generateRoster` (`src/lib/scheduler/engine.ts`) is a pure, deterministic 6-step function with no DB or UI imports: (1) build daily demand, (2) block approved leave, unavailability, and locked cells, (3) assign lowest-cost, capacity-aware weekly offs while avoiding owner+backup off on the same day and enforcing max 6 working days in a row across month boundaries, (4) fill hardest demand first (primary → ranked backup without stealing capacity from a backup's own primary duties), (5) run bounded same-week repair swaps that never worsen `NO_REST`, and (6) validate the full result with `validateRoster`.

3. **How are single-owner and shared brands handled?**
   Both use the exact same schema and scheduler. Single-owner brands assign one employee as `primary` across their processes (≤4h total of 8h capacity in seed data so paired backups remain feasible). Shared brands split processes across 2–3 employees or assign multiple primaries to the same process with `min_staff: 2`.

4. **What happens when an all-processes owner is unavailable?**
   Each required process on that date is checked independently. If a trained backup with matching shift and spare capacity is free, they receive the cover duty along with a plain-English reason and the brand's handover card. On the `16 Jan` Kettle & Kin demo leave request, approving recomputes only that Monday–Sunday week, shows the minimal schedule diff beforehand, and generates copyable messages for everyone affected.

5. **How are conflicts and staff shortages handled?**
   Approved leave and mandatory rest are never overridden. Client coverage beats preferred off days. Unsolvable gaps stay visible with plain-English explanations and up to 3 rescue options — each simulated through `validateRoster` so no suggested fix can introduce a new hard violation. Publishing with unresolved gaps requires a written reason saved to `change_log`.

6. **What is automated, what stays with humans, and why?**
   Demand building, off-day placement, duty matching, rule validation, fragility scoring, and minimal week-scoped recomputation are automated and deterministic. Leave approval, assigning skilled unassigned staff, approving comp-off work, manual edits, and publishing with gaps stay with humans because they involve client and team trade-offs.

7. **What changes if team and brand count double?**
   For ~64 employees and ~50 brands, the greedy+repair engine still completes in around a second thanks to `O(1)` indexed maps and bounded repair trials. Database reads already paginate via `.range()` to avoid Supabase's 1,000-row cap; at larger scale, moving to month-scoped SQL queries and background generation jobs would be the next step.

8. **What would one more week improve first?**
   Replacing the greedy scheduler with a constraint solver such as **Google OR-Tools CP-SAT** for provably optimal schedules, adding a multi-month comp-off ledger balance, and adding direct Slack/email notifications alongside copyable change text.

## Known Limitation

The current scheduler is a **greedy algorithm with bounded local repair**, so a reported gap may not always be provably unavoidable on complex shared schedules. At larger scale, consider a constraint solver such as **Google OR-Tools CP-SAT**.
