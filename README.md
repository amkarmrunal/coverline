# CoverLine

CoverLine is a smart roster management system for D2C operations teams running **Customer Support (CS)**, **Abandoned Cart Conversions (ACC)**, **Retention**, and **NDR** across multiple brands.

Its core promise: **no brand goes uncovered without the manager knowing in advance.**

## Tech Stack

- **App:** Next.js (App Router), TypeScript
- **Styling:** Tailwind CSS v4
- **Database:** Supabase (Postgres) via server-only API routes, with an automatic local JSON fallback (`.data/coverline-store.json`) for local development
- **Tests:** Vitest
- **Export:** CSV

No login is required. A header switch chooses between **Operations manager** and each **Pod lead** (which filters views to that pod).

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. *(Optional for local dev, required for production)* Add your Supabase credentials to `.env.local` and run `supabase/schema.sql` in the Supabase SQL Editor:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```
   The service role key is only ever read inside server code and is never sent to the browser.
4. Run the development server:
   ```bash
   npm run dev
   ```
5. Run tests and type checks:
   ```bash
   npx tsc --noEmit
   npm test
   ```

## Folder Structure

```text
src/
  app/            Routes and API endpoints only (thin pages)
  features/       plan/  roster/  changes/  setup/
  components/     Shared UI shell and context provider
  lib/scheduler/  Pure scheduling engine, validator, risk, insights, and tests
  lib/data/       Types, validation schemas, seed data, and server-only store
```

## Rules & Assumptions

**Hard rules (never broken silently):**
- `GAP`: A required brand process has nobody assigned.
- `UNDERSTAFFED`: Fewer people than `min_staff`.
- `ON_LEAVE`: A duty is given to someone on approved leave, holiday, comp-off, or weekly off.
- `OVER_CAPACITY`: Duty hours exceed daily capacity.
- `SHIFT_MISMATCH`: Shift window does not fully cover the process window.
- `NO_SKILL`: Employee lacks the required process skill.
- `NO_REST`: More than 6 working days in a row.
- `OFFS_SHORT`: Fewer weekly offs than required in a full Monday–Sunday week.

**Soft rules (warnings):** preferred off day missed, uneven Sunday or holiday work, backup changed often.

**Comp-off:** Working on a public holiday, or on a weekly off with manager approval, earns one comp-off. Approved extra work does not count as `OFFS_SHORT`, though `NO_REST` still applies.

## Approach Note (8 Questions)

1. **How are employees, brands, processes, pods and relationships modelled?**
   The brand calendar (`brand_processes`) and each person's schedule (`roster_days`) are strictly separate. `pods` group employees and brands; `assignments` link employees to specific `brand_processes` with a `primary` or `backup` role and priority; `coverage_overrides`, `holidays`, `unavailability`, and `leaves` layer exceptions on top. All 13 tables are mirrored in `supabase/schema.sql` and `src/lib/data/types.ts`.

2. **How is a roster generated and checked?**
   `generateRoster` in `src/lib/scheduler/engine.ts` is a pure, deterministic 6-step function: (1) build daily demand, (2) lock approved leave, unavailability, and locked cells, (3) assign lowest-cost weekly offs (capacity-aware, avoiding owner+backup off on the same day, and enforcing max 6 working days in a row), (4) fill hardest demand first (primary → ranked backup), (5) bounded repair swaps within the same week, and (6) validate the whole result with `validateRoster`.

3. **How are single-owner and shared brands handled?**
   Both use the exact same model. A single-owner brand assigns one employee as `primary` across its processes (at most 4h total of their 8h capacity in seed data, leaving room to cover a paired brand). Shared brands split processes across 2–3 employees or list multiple primaries on the same process with `min_staff: 2`.

4. **What happens when an all-processes owner is unavailable?**
   Every required process on that date is evaluated independently. If a trained backup with matching shift and spare capacity is available, they receive the cover duty with a plain-English reason and the brand's handover card. In the **16 Jan** demo leave request for Kettle & Kin, only the affected Monday–Sunday week is recomputed, the minimal cell diff is shown before approval, and copyable change messages are created after applying.

5. **How are conflicts and staff shortages handled?**
   Approved leave and mandatory rest are never overridden. Client coverage beats preferred off days. If a gap cannot be solved (like **Kaveri Craft `Tamil CS` on 26 Jan** when both trained people are on approved leave), the gap stays visible with a plain-English explanation and up to three rescue options. Publishing with unresolved gaps requires a written reason saved to `change_log`.

6. **What is automated, what stays with humans, and why?**
   Demand calculation, off-day placement, duty matching, rule checking, fragility scoring, and minimal-diff recomputation are automated and deterministic. Approving leave, assigning skilled unassigned staff, approving comp-off work, overriding a manual edit, and publishing with gaps stay with humans because they carry client and team trade-offs.

7. **What changes if team and brand count double?**
   For ~64 employees and ~50 brands, the pure greedy+repair engine still runs in under a second because hot lookups use indexed maps (`O(1)`) and repair trials are bounded. The main upgrades would be moving from a single-JSON-row fetch to paginated/month-scoped Supabase queries and moving generation to a background job if months span large pods.

8. **What would one more week improve first?**
   Replacing the greedy scheduler with a constraint solver (such as **Google OR-Tools CP-SAT**) so gaps are provably optimal rather than heuristic, adding multi-month comp-off ledger balances, and adding direct notifications (Slack/email) instead of copyable change text.

## Known Limitation

The current scheduler is a **greedy algorithm with bounded local repair**, so a reported gap may not always be provably unavoidable on complex shared schedules. At larger scale, a constraint solver such as **Google OR-Tools CP-SAT** should be used.
"# coverline" 
