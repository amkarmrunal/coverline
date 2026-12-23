import { NextResponse } from "next/server";
import { z } from "zod";
import { getAllData, saveGeneratedRoster } from "@/lib/server/store";
import { generateRoster } from "@/lib/scheduler";

const generateSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format"),
  actor: z.string().min(1).default("Operations manager"),
  ignoreLocks: z.boolean().optional().default(false),
});

function getPreviousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 2, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { month, actor, ignoreLocks } = parsed.data;
    const data = await getAllData();

    const prevMonth = getPreviousMonth(month);
    const prevRoster = data.rosters.find((r) => r.month === prevMonth);
    const prevDays = prevRoster
      ? data.roster_days.filter((rd) => rd.roster_id === prevRoster.id)
      : [];

    const existingRoster = data.rosters.find((r) => r.month === month);
    const nextVersion = existingRoster ? existingRoster.version + 1 : 1;

    const lockedDays =
      existingRoster && !ignoreLocks
        ? data.roster_days.filter(
            (rd) => rd.roster_id === existingRoster.id && rd.locked
          )
        : [];
    const lockedDayIds = new Set(lockedDays.map((d) => d.id));
    const lockedDuties = data.duties.filter((d) => lockedDayIds.has(d.roster_day_id));

    const result = generateRoster({
      month,
      pods: data.pods,
      employees: data.employees,
      brands: data.brands,
      brand_processes: data.brand_processes,
      coverage_overrides: data.coverage_overrides,
      assignments: data.assignments,
      holidays: data.holidays,
      unavailability: data.unavailability,
      leaves: data.leaves,
      previous_roster_days: prevDays,
      locked_roster_days: lockedDays,
      locked_duties: lockedDuties,
      version: nextVersion,
    });

    await saveGeneratedRoster({
      roster: result.roster,
      rosterDays: result.roster_days,
      duties: result.duties,
      actor,
      what: `Generated ${month} roster (v${nextVersion})`,
      why:
        result.hard_violations.length === 0
          ? "No hard violations found."
          : `${result.hard_violations.length} hard issue(s) need attention (${lockedDays.length} locked cell(s) preserved).`,
    });

    return NextResponse.json({
      roster: result.roster,
      hard_violations: result.hard_violations,
      soft_violations: result.soft_violations,
      comp_offs_earned: result.comp_offs_earned,
      valid: result.valid,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate roster";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
