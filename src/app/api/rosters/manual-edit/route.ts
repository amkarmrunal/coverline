import { NextResponse } from "next/server";
import { z } from "zod";
import { getAllData, saveManualCellEdit } from "@/lib/data/store";
import { validateRoster, type Violation } from "@/lib/scheduler";
import type { Duty, RosterDay } from "@/lib/data/types";

const manualEditSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  employee_id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["working", "weekly_off", "holiday", "leave", "comp_off"]),
  brand_process_ids: z.array(z.string().min(1)).default([]),
  reason: z.string().trim().min(1, "Please provide a brief reason for this edit."),
  actor: z.string().min(1).default("Operations manager"),
  previewOnly: z.boolean().optional().default(false),
});

function getPreviousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 2, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = manualEditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const {
      month,
      employee_id,
      date,
      status,
      brand_process_ids,
      reason,
      actor,
      previewOnly,
    } = parsed.data;

    const data = await getAllData();
    const roster = data.rosters.find((r) => r.month === month);
    if (!roster) {
      return NextResponse.json(
        { error: `No roster generated for ${month} yet.` },
        { status: 404 }
      );
    }

    const prevMonth = getPreviousMonth(month);
    const prevRoster = data.rosters.find((r) => r.month === prevMonth);
    const prevDays = prevRoster
      ? data.roster_days.filter((rd) => rd.roster_id === prevRoster.id)
      : [];

    const existingDays = data.roster_days.filter(
      (rd) => rd.roster_id === roster.id
    );
    const existingRdIds = new Set(existingDays.map((d) => d.id));
    const existingDuties = data.duties.filter((d) =>
      existingRdIds.has(d.roster_day_id)
    );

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
      previous_roster_days: prevDays,
    };

    const beforeViolations = validateRoster(
      scheduleInput,
      existingDays,
      existingDuties
    );

    const targetId =
      existingDays.find(
        (rd) => rd.employee_id === employee_id && rd.date === date
      )?.id ?? `rd-${roster.id}-${employee_id}-${date}`;

    const proposedDay: RosterDay = {
      id: targetId,
      roster_id: roster.id,
      employee_id,
      date,
      status,
      locked: true,
      reason: `Manual edit by ${actor}: ${reason}`,
    };

    const uniqueBpIds = [...new Set(brand_process_ids)];
    const proposedDayDuties: Duty[] = uniqueBpIds.map((bpId) => {
      const asg = data.assignments.find(
        (a) => a.employee_id === employee_id && a.brand_process_id === bpId
      );
      const isCover = !asg || asg.role === "backup";
      return {
        id: `duty-${targetId}-${bpId}`,
        roster_day_id: targetId,
        brand_process_id: bpId,
        is_cover: isCover,
        reason: `Manually assigned by ${actor}: ${reason}`,
      };
    });

    const afterDays = existingDays.some((rd) => rd.id === targetId)
      ? existingDays.map((rd) => (rd.id === targetId ? proposedDay : rd))
      : [...existingDays, proposedDay];

    const afterDuties = [
      ...existingDuties.filter((d) => d.roster_day_id !== targetId),
      ...proposedDayDuties,
    ];

    const afterViolations = validateRoster(scheduleInput, afterDays, afterDuties);

    const beforeIds = new Set(beforeViolations.map((v) => v.id));
    const afterIds = new Set(afterViolations.map((v) => v.id));
    const added: Violation[] = afterViolations.filter((v) => !beforeIds.has(v.id));
    const resolved: Violation[] = beforeViolations.filter(
      (v) => !afterIds.has(v.id)
    );

    const beforeHard = beforeViolations.filter((v) => v.severity === "hard").length;
    const afterHard = afterViolations.filter((v) => v.severity === "hard").length;

    if (!previewOnly) {
      const empName =
        data.employees.find((e) => e.id === employee_id)?.name ?? employee_id;
      await saveManualCellEdit({
        rosterId: roster.id,
        rosterDay: proposedDay,
        duties: proposedDayDuties,
        actor,
        what: `Edited ${empName} on ${date} (${status}, ${proposedDayDuties.length} duties) [locked]`,
        why: reason,
      });
    }

    return NextResponse.json({
      previewOnly,
      before: { hardCount: beforeHard, totalCount: beforeViolations.length },
      after: { hardCount: afterHard, totalCount: afterViolations.length },
      added,
      resolved,
      hasNewHardViolation: added.some((v) => v.severity === "hard"),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to apply manual edit";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
