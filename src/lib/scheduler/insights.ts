import { formatShortDate, getWeekday, shiftCoversWindow } from "./dates";
import { buildMonthlyDemand } from "./demand";
import { computeCompOffsEarned } from "./validator";
import type { CoverLineData, Duty, RosterDay } from "@/lib/data/types";
import type { ScheduleInput } from "./types";

export interface AbsenceDrillBreak {
  date: string;
  brand_id: string;
  brand_name: string;
  brand_process_id: string;
  process: string;
  remaining_eligible: number;
  min_staff: number;
  reason: string;
}

export interface AbsenceDrillResult {
  employee_id: string;
  employee_name: string;
  start_date: string;
  end_date: string;
  breaks: AbsenceDrillBreak[];
  affected_brand_count: number;
}

/**
 * Simulates removing an employee across [startDate, endDate] without saving anything.
 * Checks which required brand processes drop below min_staff (or hit 0).
 */
export function runAbsenceDrill(
  input: ScheduleInput,
  employeeId: string,
  startDate: string,
  endDate: string
): AbsenceDrillResult {
  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const emp = empMap.get(employeeId);
  const demand = buildMonthlyDemand(input).filter(
    (d) => d.date >= startDate && d.date <= endDate
  );

  const approvedLeaves = new Set(
    input.leaves
      .filter((l) => l.status === "approved")
      .map((l) => `${l.employee_id}::${l.date}`)
  );

  const asgsByBp = new Map<string, typeof input.assignments>();
  for (const a of input.assignments) {
    const list = asgsByBp.get(a.brand_process_id) ?? [];
    list.push(a);
    asgsByBp.set(a.brand_process_id, list);
  }

  const breaks: AbsenceDrillBreak[] = [];
  const affectedBrands = new Set<string>();

  for (const d of demand) {
    const asgs = asgsByBp.get(d.brand_process_id) ?? [];
    // Skip processes this employee isn't even assigned to
    if (!asgs.some((a) => a.employee_id === employeeId)) continue;

    const remainingEligible = new Set<string>();
    for (const a of asgs) {
      if (a.employee_id === employeeId) continue;
      const cand = empMap.get(a.employee_id);
      if (!cand || !cand.active) continue;
      if (!cand.skills.includes(d.process)) continue;
      if (
        !shiftCoversWindow(
          cand.shift_start,
          cand.shift_end,
          d.window_start,
          d.window_end
        )
      ) {
        continue;
      }
      if (approvedLeaves.has(`${cand.id}::${d.date}`)) continue;
      remainingEligible.add(cand.id);
    }

    if (remainingEligible.size < d.min_staff) {
      affectedBrands.add(d.brand_id);
      breaks.push({
        date: d.date,
        brand_id: d.brand_id,
        brand_name: d.brand_name,
        brand_process_id: d.brand_process_id,
        process: d.process,
        remaining_eligible: remainingEligible.size,
        min_staff: d.min_staff,
        reason:
          remainingEligible.size === 0
            ? `${d.brand_name} ${d.process} has nobody left to cover on ${formatShortDate(d.date)}.`
            : `${d.brand_name} ${d.process} drops to ${remainingEligible.size} of ${d.min_staff} required people on ${formatShortDate(d.date)}.`,
      });
    }
  }

  return {
    employee_id: employeeId,
    employee_name: emp?.name ?? employeeId,
    start_date: startDate,
    end_date: endDate,
    breaks,
    affected_brand_count: affectedBrands.size,
  };
}

export interface BrandFragilityRow {
  brand_id: string;
  brand_name: string;
  pod_id: string;
  primary_owner_names: string[];
  required_days: number;
  risky_days: number;
  fragility_pct: number;
}

/**
 * For each brand, calculates the share of required brand-days that would break
 * if its primary owner were absent. Sorted highest risk first.
 */
export function computeFragilityScores(
  input: ScheduleInput,
  podIdFilter?: string | null
): BrandFragilityRow[] {
  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const demand = buildMonthlyDemand(input);

  const asgsByBp = new Map<string, typeof input.assignments>();
  for (const a of input.assignments) {
    const list = asgsByBp.get(a.brand_process_id) ?? [];
    list.push(a);
    asgsByBp.set(a.brand_process_id, list);
  }

  const approvedLeaves = new Set(
    input.leaves
      .filter((l) => l.status === "approved")
      .map((l) => `${l.employee_id}::${l.date}`)
  );

  const rows: BrandFragilityRow[] = [];

  for (const brand of input.brands) {
    if (podIdFilter && brand.pod_id !== podIdFilter) continue;
    const brandDemand = demand.filter((d) => d.brand_id === brand.id);
    const reqDates = new Set(brandDemand.map((d) => d.date));
    const riskyDates = new Set<string>();
    const primaryOwnerIds = new Set<string>();

    for (const d of brandDemand) {
      const asgs = asgsByBp.get(d.brand_process_id) ?? [];
      const primaries = asgs.filter((a) => a.role === "primary");
      for (const p of primaries) primaryOwnerIds.add(p.employee_id);

      // Simulate losing any one primary owner on this date
      for (const p of primaries) {
        const remaining = new Set<string>();
        for (const a of asgs) {
          if (a.employee_id === p.employee_id) continue;
          const cand = empMap.get(a.employee_id);
          if (!cand || !cand.active) continue;
          if (!cand.skills.includes(d.process)) continue;
          if (
            !shiftCoversWindow(
              cand.shift_start,
              cand.shift_end,
              d.window_start,
              d.window_end
            )
          ) {
            continue;
          }
          if (approvedLeaves.has(`${cand.id}::${d.date}`)) continue;
          remaining.add(cand.id);
        }
        if (remaining.size < d.min_staff) {
          riskyDates.add(d.date);
          break;
        }
      }
    }

    const requiredDays = reqDates.size;
    const riskyDays = riskyDates.size;
    const pct = requiredDays > 0 ? Math.round((riskyDays / requiredDays) * 100) : 0;

    rows.push({
      brand_id: brand.id,
      brand_name: brand.name,
      pod_id: brand.pod_id,
      primary_owner_names: [...primaryOwnerIds].map(
        (id) => empMap.get(id)?.name ?? id
      ),
      required_days: requiredDays,
      risky_days: riskyDays,
      fragility_pct: pct,
    });
  }

  rows.sort((a, b) => {
    if (b.fragility_pct !== a.fragility_pct) return b.fragility_pct - a.fragility_pct;
    if (b.risky_days !== a.risky_days) return b.risky_days - a.risky_days;
    return a.brand_name < b.brand_name ? -1 : a.brand_name > b.brand_name ? 1 : 0;
  });

  return rows;
}

export interface CrossTrainingSuggestion {
  id: string;
  employee_id: string;
  employee_name: string;
  brand_id: string;
  brand_name: string;
  brand_process_id: string;
  process: string;
  risky_days_fixed: number;
  label: string;
}

/**
 * Cross-training advisor (Section 6 #4):
 * Finds fragile processes and recommends the best same-pod (or shift-matching)
 * person to cross-train as a backup.
 */
export function computeCrossTrainingSuggestions(
  input: ScheduleInput,
  podIdFilter?: string | null,
  limit = 10
): CrossTrainingSuggestion[] {
  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const brandMap = new Map(input.brands.map((b) => [b.id, b]));
  const demand = buildMonthlyDemand(input);

  const demandDaysByBp = new Map<string, string[]>();
  for (const d of demand) {
    const list = demandDaysByBp.get(d.brand_process_id) ?? [];
    list.push(d.date);
    demandDaysByBp.set(d.brand_process_id, list);
  }

  const asgsByBp = new Map<string, typeof input.assignments>();
  for (const a of input.assignments) {
    const list = asgsByBp.get(a.brand_process_id) ?? [];
    list.push(a);
    asgsByBp.set(a.brand_process_id, list);
  }

  const suggestions: CrossTrainingSuggestion[] = [];

  for (const bp of input.brand_processes) {
    const brand = brandMap.get(bp.brand_id);
    if (!brand) continue;
    if (podIdFilter && brand.pod_id !== podIdFilter) continue;

    const bpDays = demandDaysByBp.get(bp.id) ?? [];
    if (bpDays.length === 0) continue;

    const asgs = asgsByBp.get(bp.id) ?? [];
    const assignedIds = new Set(asgs.map((a) => a.employee_id));

    // Only suggest training if the process is currently short on backups
    const eligibleBackups = asgs.filter((a) => {
      if (a.role !== "backup") return false;
      const e = empMap.get(a.employee_id);
      return (
        e &&
        e.active &&
        e.skills.includes(bp.process) &&
        shiftCoversWindow(e.shift_start, e.shift_end, bp.window_start, bp.window_end)
      );
    });
    if (eligibleBackups.length >= bp.min_staff) continue;

    // Pick best untrained candidate: shift matches, same pod preferred, fewest total assignments
    const assignmentCount = new Map<string, number>();
    for (const a of input.assignments) {
      assignmentCount.set(
        a.employee_id,
        (assignmentCount.get(a.employee_id) ?? 0) + 1
      );
    }

    const candidates = input.employees
      .filter((emp) => {
        if (!emp.active || assignedIds.has(emp.id)) return false;
        return shiftCoversWindow(
          emp.shift_start,
          emp.shift_end,
          bp.window_start,
          bp.window_end
        );
      })
      .sort((a, b) => {
        const samePodA = a.pod_id === brand.pod_id ? 0 : 1;
        const samePodB = b.pod_id === brand.pod_id ? 0 : 1;
        if (samePodA !== samePodB) return samePodA - samePodB;
        const hasSkillA = a.skills.includes(bp.process) ? 0 : 1;
        const hasSkillB = b.skills.includes(bp.process) ? 0 : 1;
        if (hasSkillA !== hasSkillB) return hasSkillA - hasSkillB;
        const loadA = assignmentCount.get(a.id) ?? 0;
        const loadB = assignmentCount.get(b.id) ?? 0;
        if (loadA !== loadB) return loadA - loadB;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });

    const best = candidates[0];
    if (!best) continue;

    // Risky days fixed ≈ days where primary would have no backup (capped at month demand days)
    const riskyDaysFixed = bpDays.length;

    suggestions.push({
      id: `train-${best.id}-${bp.id}`,
      employee_id: best.id,
      employee_name: best.name,
      brand_id: brand.id,
      brand_name: brand.name,
      brand_process_id: bp.id,
      process: bp.process,
      risky_days_fixed: riskyDaysFixed,
      label: `Train ${best.name} on ${brand.name} ${bp.process}: fixes ${riskyDaysFixed} risky days.`,
    });
  }

  suggestions.sort((a, b) => {
    if (b.risky_days_fixed !== a.risky_days_fixed) {
      return b.risky_days_fixed - a.risky_days_fixed;
    }
    return a.label < b.label ? -1 : a.label > b.label ? 1 : 0;
  });

  return suggestions.slice(0, limit);
}

export interface FairnessRow {
  employee_id: string;
  employee_name: string;
  pod_id: string;
  sundays_and_holidays_worked: number;
  cover_duties: number;
  comp_offs_owed: number;
  total_working_days: number;
}

/**
 * Fairness meter (Section 6 #12):
 * Per person: Sundays and holidays worked, cover duties, and comp-offs owed.
 */
export function computeFairnessMetrics(
  input: ScheduleInput,
  rosterDays: RosterDay[],
  duties: Duty[],
  podIdFilter?: string | null
): FairnessRow[] {
  const holidaySet = new Set(input.holidays.map((h) => h.date));
  const compOffs = computeCompOffsEarned(input, rosterDays, duties);
  const compOffCountByEmp = new Map<string, number>();
  for (const c of compOffs) {
    compOffCountByEmp.set(
      c.employee_id,
      (compOffCountByEmp.get(c.employee_id) ?? 0) + 1
    );
  }

  const dutiesByRd = new Map<string, Duty[]>();
  for (const d of duties) {
    const list = dutiesByRd.get(d.roster_day_id) ?? [];
    list.push(d);
    dutiesByRd.set(d.roster_day_id, list);
  }

  const rows: FairnessRow[] = [];

  for (const emp of input.employees) {
    if (!emp.active) continue;
    if (podIdFilter && emp.pod_id !== podIdFilter) continue;

    const empDays = rosterDays.filter((rd) => rd.employee_id === emp.id);
    let workingDays = 0;
    let sunHolWorked = 0;
    let coverCount = 0;

    for (const rd of empDays) {
      if (rd.status === "working") {
        workingDays++;
        const dayDuties = dutiesByRd.get(rd.id) ?? [];
        if (dayDuties.length > 0 && (getWeekday(rd.date) === 0 || holidaySet.has(rd.date))) {
          sunHolWorked++;
        }
        coverCount += dayDuties.filter((d) => d.is_cover).length;
      }
    }

    rows.push({
      employee_id: emp.id,
      employee_name: emp.name,
      pod_id: emp.pod_id,
      sundays_and_holidays_worked: sunHolWorked,
      cover_duties: coverCount,
      comp_offs_owed: compOffCountByEmp.get(emp.id) ?? 0,
      total_working_days: workingDays,
    });
  }

  rows.sort((a, b) => {
    if (b.sundays_and_holidays_worked !== a.sundays_and_holidays_worked) {
      return b.sundays_and_holidays_worked - a.sundays_and_holidays_worked;
    }
    if (b.cover_duties !== a.cover_duties) return b.cover_duties - a.cover_duties;
    return a.employee_name < b.employee_name ? -1 : a.employee_name > b.employee_name ? 1 : 0;
  });

  return rows;
}

/**
 * Generates CSV string for exporting the active month's roster.
 */
export function buildRosterCsv(
  data: CoverLineData,
  rosterDays: RosterDay[],
  duties: Duty[]
): string {
  const empMap = new Map(data.employees.map((e) => [e.id, e]));
  const podMap = new Map(data.pods.map((p) => [p.id, p]));
  const brandMap = new Map(data.brands.map((b) => [b.id, b]));
  const bpMap = new Map(data.brand_processes.map((bp) => [bp.id, bp]));
  const dutiesByRd = new Map<string, Duty[]>();
  for (const d of duties) {
    const list = dutiesByRd.get(d.roster_day_id) ?? [];
    list.push(d);
    dutiesByRd.set(d.roster_day_id, list);
  }

  function esc(val: string): string {
    return `"${String(val).replaceAll('"', '""')}"`;
  }

  const lines = [
    ["Date", "Employee", "Pod", "Status", "Locked", "Duties", "Reason"]
      .map(esc)
      .join(","),
  ];

  const sorted = [...rosterDays].sort((a, b) =>
    a.date === b.date
      ? a.employee_id < b.employee_id
        ? -1
        : a.employee_id > b.employee_id
          ? 1
          : 0
      : a.date < b.date
        ? -1
        : 1
  );

  for (const rd of sorted) {
    const emp = empMap.get(rd.employee_id);
    const pod = emp ? podMap.get(emp.pod_id) : null;
    const dayDuties = (dutiesByRd.get(rd.id) ?? []).map((d) => {
      const bp = bpMap.get(d.brand_process_id);
      const brand = bp ? brandMap.get(bp.brand_id) : null;
      return `${brand?.name ?? ""} ${bp?.process ?? d.brand_process_id}${d.is_cover ? " (cover)" : ""}`;
    });

    lines.push(
      [
        rd.date,
        emp?.name ?? rd.employee_id,
        pod?.name ?? "",
        rd.status,
        rd.locked ? "yes" : "no",
        dayDuties.join("; "),
        rd.reason,
      ]
        .map(esc)
        .join(",")
    );
  }

  return lines.join("\n");
}
