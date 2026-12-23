import { NextResponse } from "next/server";
import { z } from "zod";
import { getAllData, publishRosterRecord } from "@/lib/server/store";
import { validateRoster } from "@/lib/scheduler";

const publishSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  actor: z.string().min(1),
  actorMode: z.enum(["manager", "pod_lead"]),
  reason: z.string().trim().optional().default(""),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = publishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { month, actor, actorMode, reason } = parsed.data;
    if (actorMode === "pod_lead") {
      return NextResponse.json(
        { error: "Pod leads cannot publish a roster. Switch to Operations manager." },
        { status: 403 }
      );
    }

    const data = await getAllData();
    const roster = data.rosters.find((r) => r.month === month);
    if (!roster) {
      return NextResponse.json(
        { error: `No roster generated for ${month} yet.` },
        { status: 404 }
      );
    }

    const rosterDays = data.roster_days.filter((rd) => rd.roster_id === roster.id);
    const rdIds = new Set(rosterDays.map((rd) => rd.id));
    const duties = data.duties.filter((d) => rdIds.has(d.roster_day_id));

    const violations = validateRoster(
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
      },
      rosterDays,
      duties
    );
    const hardViolations = violations.filter((v) => v.severity === "hard");

    if (hardViolations.length > 0 && reason.length < 3) {
      return NextResponse.json(
        {
          error: `This roster has ${hardViolations.length} unresolved hard issue(s). Enter a written reason to publish with gaps.`,
          hardCount: hardViolations.length,
        },
        { status: 400 }
      );
    }

    const status =
      hardViolations.length > 0 ? "published_with_gaps" : "published";

    await publishRosterRecord({
      rosterId: roster.id,
      status,
      actor,
      what:
        status === "published_with_gaps"
          ? `Published ${month} roster v${roster.version} with ${hardViolations.length} gap(s)`
          : `Published ${month} roster v${roster.version}`,
      why:
        status === "published_with_gaps"
          ? reason
          : reason || "All hard rules satisfied.",
    });

    return NextResponse.json({
      status,
      hardCount: hardViolations.length,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to publish roster";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
