import { formatShortDate, shiftCoversWindow } from "./dates";
import { buildMonthlyDemand } from "./demand";
import type { CoverLineData, Duty, RosterDay } from "@/lib/data/types";
import type { Violation } from "./types";

export interface RiskRadarItem {
  id: string;
  severity: "critical" | "warning";
  brand_id: string;
  brand_name: string;
  brand_process_id: string;
  process: string;
  date?: string;
  reason: string;
}

/**
 * Pure pre-generation risk radar (Section 6 #9):
 * Lists brands and dates that cannot be covered OR depend on a single person with no backup.
 */
export function computeRiskRadar(
  data: CoverLineData,
  month: string,
  podIdFilter?: string | null
): RiskRadarItem[] {
  const items: RiskRadarItem[] = [];
  const demand = buildMonthlyDemand({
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
  });

  const brandMap = new Map(data.brands.map((b) => [b.id, b]));
  const empMap = new Map(data.employees.map((e) => [e.id, e]));
  const approvedLeaves = new Set(
    data.leaves
      .filter((l) => l.status === "approved")
      .map((l) => `${l.employee_id}::${l.date}`)
  );

  // 1) Structural single-point-of-failure processes (no trained backup / fewer assigned than min_staff + 1)
  const seenBp = new Set<string>();
  for (const bp of data.brand_processes) {
    const brand = brandMap.get(bp.brand_id);
    if (!brand) continue;
    if (podIdFilter && brand.pod_id !== podIdFilter) continue;

    const assigned = data.assignments.filter((a) => {
      if (a.brand_process_id !== bp.id) return false;
      const emp = empMap.get(a.employee_id);
      return (
        emp &&
        emp.active &&
        emp.skills.includes(bp.process) &&
        shiftCoversWindow(emp.shift_start, emp.shift_end, bp.window_start, bp.window_end)
      );
    });

    const backups = assigned.filter((a) => a.role === "backup");
    if (backups.length === 0 && !seenBp.has(bp.id)) {
      seenBp.add(bp.id);
      const primaryNames = assigned
        .filter((a) => a.role === "primary")
        .map((a) => empMap.get(a.employee_id)?.name ?? a.employee_id);
      items.push({
        id: `risk-no-backup-${bp.id}`,
        severity: "warning",
        brand_id: brand.id,
        brand_name: brand.name,
        brand_process_id: bp.id,
        process: bp.process,
        reason:
          primaryNames.length > 0
            ? `Depends only on ${primaryNames.join(", ")} — no eligible backup assigned.`
            : `No eligible primary or backup assigned.`,
      });
    }
  }

  // 2) Specific dates where approved leaves leave fewer eligible people than min_staff
  for (const d of demand) {
    const brand = brandMap.get(d.brand_id);
    if (!brand) continue;
    if (podIdFilter && brand.pod_id !== podIdFilter) continue;

    const eligibleToday = data.assignments.filter((a) => {
      if (a.brand_process_id !== d.brand_process_id) return false;
      const emp = empMap.get(a.employee_id);
      if (!emp || !emp.active) return false;
      if (!emp.skills.includes(d.process)) return false;
      if (
        !shiftCoversWindow(emp.shift_start, emp.shift_end, d.window_start, d.window_end)
      ) {
        return false;
      }
      return !approvedLeaves.has(`${emp.id}::${d.date}`);
    });

    if (eligibleToday.length === 0) {
      items.push({
        id: `risk-date-gap-${d.brand_process_id}-${d.date}`,
        severity: "critical",
        brand_id: brand.id,
        brand_name: brand.name,
        brand_process_id: d.brand_process_id,
        process: d.process,
        date: d.date,
        reason: `Nobody is available to cover ${brand.name} ${d.process} on ${formatShortDate(d.date)}.`,
      });
    } else if (eligibleToday.length < d.min_staff) {
      items.push({
        id: `risk-date-under-${d.brand_process_id}-${d.date}`,
        severity: "critical",
        brand_id: brand.id,
        brand_name: brand.name,
        brand_process_id: d.brand_process_id,
        process: d.process,
        date: d.date,
        reason: `Only ${eligibleToday.length} of ${d.min_staff} required people available on ${formatShortDate(d.date)}.`,
      });
    }
  }

  // Critical first, then by date, then brand name
  items.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === "critical" ? -1 : 1;
    const da = a.date ?? "9999-99-99";
    const db = b.date ?? "9999-99-99";
    if (da !== db) return da < db ? -1 : da > db ? 1 : 0;
    return a.brand_name < b.brand_name ? -1 : a.brand_name > b.brand_name ? 1 : 0;
  });

  return items;
}

export type RibbonCellState = "off" | "primary" | "backup" | "gap";

export interface RibbonDaySummary {
  date: string;
  state: RibbonCellState;
  requiredProcesses: number;
  coveredProcesses: number;
  coverDuties: number;
  gapViolations: Violation[];
  duties: {
    duty: Duty;
    employeeName: string;
    process: string;
  }[];
}

/**
 * Computes consistent daily ribbon cell state for a brand from a single roster.
 * Guarantees Coverage, Brand Page, Today, and Roster views always agree.
 */
export function computeBrandRibbon(
  brandId: string,
  days: string[],
  data: CoverLineData,
  rosterDays: RosterDay[],
  duties: Duty[],
  violations: Violation[],
  month: string,
  processFilter?: string | null
): RibbonDaySummary[] {
  const empMap = new Map(data.employees.map((e) => [e.id, e]));
  const bpMap = new Map(data.brand_processes.map((bp) => [bp.id, bp]));
  const rdById = new Map(rosterDays.map((rd) => [rd.id, rd]));

  const brandBps = data.brand_processes.filter(
    (bp) => bp.brand_id === brandId && (!processFilter || bp.process === processFilter)
  );
  const bpIdSet = new Set(brandBps.map((bp) => bp.id));

  const demand = buildMonthlyDemand({
    month,
    pods: data.pods,
    employees: data.employees,
    brands: data.brands,
    brand_processes: brandBps,
    coverage_overrides: data.coverage_overrides,
    assignments: data.assignments,
    holidays: data.holidays,
    unavailability: data.unavailability,
    leaves: data.leaves,
  });

  const demandByDate = new Map<string, number>();
  for (const d of demand) {
    demandByDate.set(d.date, (demandByDate.get(d.date) ?? 0) + 1);
  }

  const dutiesByDate = new Map<
    string,
    { duty: Duty; employeeName: string; process: string }[]
  >();
  for (const duty of duties) {
    if (!bpIdSet.has(duty.brand_process_id)) continue;
    const rd = rdById.get(duty.roster_day_id);
    if (!rd) continue;
    const bp = bpMap.get(duty.brand_process_id);
    const list = dutiesByDate.get(rd.date) ?? [];
    list.push({
      duty,
      employeeName: empMap.get(rd.employee_id)?.name ?? rd.employee_id,
      process: bp?.process ?? duty.brand_process_id,
    });
    dutiesByDate.set(rd.date, list);
  }

  const violationsByDate = new Map<string, Violation[]>();
  for (const v of violations) {
    if (!v.date || (v.code !== "GAP" && v.code !== "UNDERSTAFFED")) continue;
    if (!v.brand_process_id || !bpIdSet.has(v.brand_process_id)) continue;
    const list = violationsByDate.get(v.date) ?? [];
    list.push(v);
    violationsByDate.set(v.date, list);
  }

  return days.map((date) => {
    const req = demandByDate.get(date) ?? 0;
    const dayDuties = dutiesByDate.get(date) ?? [];
    const dayGaps = violationsByDate.get(date) ?? [];
    const coverCount = dayDuties.filter((d) => d.duty.is_cover).length;
    const coveredBps = new Set(dayDuties.map((d) => d.duty.brand_process_id)).size;

    let state: RibbonCellState = "off";
    if (req > 0) {
      if (dayGaps.length > 0) state = "gap";
      else if (coverCount > 0) state = "backup";
      else state = "primary";
    }

    return {
      date,
      state,
      requiredProcesses: req,
      coveredProcesses: coveredBps,
      coverDuties: coverCount,
      gapViolations: dayGaps,
      duties: dayDuties,
    };
  });
}

export function statusLetter(status: RosterDay["status"]): string {
  switch (status) {
    case "working":
      return "W";
    case "weekly_off":
      return "O";
    case "holiday":
      return "H";
    case "leave":
      return "L";
    case "comp_off":
      return "C";
  }
}
