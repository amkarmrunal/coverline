import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAllData,
  saveGeneratedRoster,
  updateEntityRecord,
} from "@/lib/server/store";
import { previewLeaveApproval } from "@/lib/scheduler";

const schema = z.object({
  leave_id: z.string().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  actor: z.string().min(1).default("Operations manager"),
  previewOnly: z.boolean().default(true),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { leave_id, month, actor, previewOnly } = parsed.data;
    const data = await getAllData();
    const leave = data.leaves.find((l) => l.id === leave_id);
    if (!leave) {
      return NextResponse.json({ error: "Leave request not found." }, { status: 404 });
    }

    const roster = data.rosters.find((r) => r.month === month);
    if (!roster) {
      return NextResponse.json(
        { error: `Generate the ${month} roster first to preview leave impact.` },
        { status: 400 }
      );
    }

    const existingDays = data.roster_days.filter((rd) => rd.roster_id === roster.id);
    const rdIds = new Set(existingDays.map((rd) => rd.id));
    const existingDuties = data.duties.filter((d) => rdIds.has(d.roster_day_id));

    const preview = previewLeaveApproval(
      {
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
        roster_id: roster.id,
        version: roster.version,
      },
      existingDays,
      existingDuties,
      leave
    );

    if (!previewOnly) {
      await updateEntityRecord("leaves", leave.id, {
        ...leave,
        status: "approved",
      });

      await saveGeneratedRoster({
        roster: {
          ...roster,
          version: roster.version + 1,
        },
        rosterDays: preview.proposed_roster_days,
        duties: preview.proposed_duties,
        actor,
        what: `Approved leave for ${preview.employee_name} on ${leave.date} (recomputed week of ${preview.affected_week_monday})`,
        why:
          preview.covered_by_backup.length > 0
            ? `Covered by: ${preview.covered_by_backup.join("; ")}`
            : `${preview.diffs.length} cell(s) updated; ${preview.after_hard_count} hard issue(s).`,
      });
    }

    return NextResponse.json({
      previewOnly,
      rosterWasPublished: roster.status !== "draft",
      preview: {
        leave_id: preview.leave_id,
        employee_name: preview.employee_name,
        date: preview.date,
        affected_week_monday: preview.affected_week_monday,
        diffs: preview.diffs,
        before_hard_count: preview.before_hard_count,
        after_hard_count: preview.after_hard_count,
        new_violations: preview.new_violations,
        resolved_violations: preview.resolved_violations,
        covered_by_backup: preview.covered_by_backup,
        messages: preview.messages,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to preview leave impact";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
