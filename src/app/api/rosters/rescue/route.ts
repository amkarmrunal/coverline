import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAllData,
  saveGeneratedRoster,
} from "@/lib/server/store";
import {
  buildChangeMessages,
  computeRosterDiff,
  formatShortDate,
} from "@/lib/scheduler";
import type { Duty, RosterDay } from "@/lib/types";

const rescueSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  kind: z.enum([
    "listed_backup",
    "move_weekly_off",
    "work_off_comp_off",
    "assign_skilled_unassigned",
  ]),
  employee_id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  brand_process_id: z.string().min(1),
  swap_to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  actor: z.string().min(1).default("Operations manager"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = rescueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { month, kind, employee_id, date, brand_process_id, swap_to_date, actor } =
      parsed.data;

    const data = await getAllData();
    const roster = data.rosters.find((r) => r.month === month);
    if (!roster) {
      return NextResponse.json(
        { error: `No roster generated for ${month} yet.` },
        { status: 404 }
      );
    }

    const emp = data.employees.find((e) => e.id === employee_id);
    const bp = data.brand_processes.find((b) => b.id === brand_process_id);
    const brand = bp ? data.brands.find((b) => b.id === bp.brand_id) : null;
    if (!emp || !bp) {
      return NextResponse.json({ error: "Employee or process not found." }, { status: 404 });
    }

    const beforeDays = data.roster_days.filter((rd) => rd.roster_id === roster.id);
    const beforeRdIds = new Set(beforeDays.map((rd) => rd.id));
    const beforeDuties = data.duties.filter((d) => beforeRdIds.has(d.roster_day_id));

    const nextDays: RosterDay[] = beforeDays.map((rd) => ({ ...rd }));
    const nextDuties: Duty[] = beforeDuties.map((d) => ({ ...d }));

    const targetRd = nextDays.find(
      (rd) => rd.employee_id === employee_id && rd.date === date
    );
    if (!targetRd) {
      return NextResponse.json({ error: "Roster day cell not found." }, { status: 404 });
    }

    if (kind === "move_weekly_off" && swap_to_date) {
      const swapRd = nextDays.find(
        (rd) => rd.employee_id === employee_id && rd.date === swap_to_date
      );
      if (swapRd) {
        swapRd.status = "weekly_off";
        swapRd.locked = true;
        swapRd.reason = `Weekly off moved from ${formatShortDate(date)} (rescue fix by ${actor}).`;
        // Drop duties on the new off day
        for (let i = nextDuties.length - 1; i >= 0; i--) {
          if (nextDuties[i].roster_day_id === swapRd.id) nextDuties.splice(i, 1);
        }
      }
    }

    targetRd.status = "working";
    targetRd.locked = true;
    targetRd.reason =
      kind === "work_off_comp_off"
        ? `Approved comp-off work on ${formatShortDate(date)} to cover ${brand?.name ?? ""} ${bp.process}.`
        : kind === "assign_skilled_unassigned"
          ? `Approved skilled cover by ${actor} for ${brand?.name ?? ""} ${bp.process}.`
          : `Rescue fix by ${actor} to cover ${brand?.name ?? ""} ${bp.process}.`;

    const existingDuty = nextDuties.find(
      (d) => d.roster_day_id === targetRd.id && d.brand_process_id === brand_process_id
    );
    if (!existingDuty) {
      nextDuties.push({
        id: `duty-${targetRd.id}-${brand_process_id}`,
        roster_day_id: targetRd.id,
        brand_process_id,
        is_cover: true,
        reason: `Rescue fix (${kind.replaceAll("_", " ")}) by ${actor}.`,
      });
    }

    const scheduleInput = {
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
    };

    const diffs = computeRosterDiff(
      scheduleInput,
      beforeDays,
      beforeDuties,
      nextDays,
      nextDuties
    );
    const messages = buildChangeMessages(scheduleInput, diffs);

    await saveGeneratedRoster({
      roster: {
        ...roster,
        version: roster.version + 1,
      },
      rosterDays: nextDays,
      duties: nextDuties,
      actor,
      what: `Applied rescue fix (${kind.replaceAll("_", " ")}) on ${brand?.name ?? ""} ${bp.process} (${date})`,
      why: `Assigned ${emp.name}${swap_to_date ? ` and moved weekly off to ${swap_to_date}` : ""}.`,
    });

    return NextResponse.json({
      rosterWasPublished: roster.status !== "draft",
      diffs,
      messages,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to apply rescue option";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
