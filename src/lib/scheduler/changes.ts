import {
  formatShortDate,
  getWeekStartMonday,
  groupByMondayWeek,
  shiftCoversWindow,
} from "./dates";
import { generateRoster } from "./engine";
import { validateRoster } from "./validator";
import type { Duty, RosterDay } from "@/lib/data/types";
import type { ScheduleInput, Violation } from "./types";

export interface RescueOption {
  id: string;
  kind:
    | "listed_backup"
    | "move_weekly_off"
    | "work_off_comp_off"
    | "assign_skilled_unassigned";
  title: string;
  employee_id: string;
  employee_name: string;
  date: string;
  brand_process_id: string;
  swap_to_date?: string;
  side_effects: string;
  creates_new_hard_violation: boolean;
}

export interface CellDiff {
  employee_id: string;
  employee_name: string;
  date: string;
  before_status: string;
  after_status: string;
  added_duties: string[];
  removed_duties: string[];
}

export interface ChangeMessage {
  employee_id: string;
  employee_name: string;
  text: string;
}

export interface LeaveImpactPreview {
  leave_id: string;
  employee_id: string;
  employee_name: string;
  date: string;
  affected_week_monday: string;
  diffs: CellDiff[];
  before_hard_count: number;
  after_hard_count: number;
  new_violations: Violation[];
  resolved_violations: Violation[];
  covered_by_backup: string[];
  messages: ChangeMessage[];
  proposed_roster_days: RosterDay[];
  proposed_duties: Duty[];
}

/**
 * Computes plain-English copyable messages for every employee whose schedule changed.
 */
export function buildChangeMessages(
  input: ScheduleInput,
  diffs: CellDiff[]
): ChangeMessage[] {
  const byEmp = new Map<string, CellDiff[]>();
  for (const d of diffs) {
    const list = byEmp.get(d.employee_id) ?? [];
    list.push(d);
    byEmp.set(d.employee_id, list);
  }

  const messages: ChangeMessage[] = [];
  for (const [empId, empDiffs] of byEmp.entries()) {
    const empName =
      input.employees.find((e) => e.id === empId)?.name ?? empId;
    const lines = empDiffs.map((diff) => {
      const parts: string[] = [];
      if (diff.before_status !== diff.after_status) {
        parts.push(
          `status changed from ${diff.before_status.replace("_", " ")} to ${diff.after_status.replace("_", " ")}`
        );
      }
      if (diff.added_duties.length > 0) {
        parts.push(`added: ${diff.added_duties.join(", ")}`);
      }
      if (diff.removed_duties.length > 0) {
        parts.push(`removed: ${diff.removed_duties.join(", ")}`);
      }
      return `- ${formatShortDate(diff.date)}: ${parts.join("; ")}`;
    });

    messages.push({
      employee_id: empId,
      employee_name: empName,
      text: `Hi ${empName},\nYour CoverLine schedule has been updated:\n${lines.join("\n")}\nPlease reply to confirm you've seen this change.`,
    });
  }

  messages.sort((a, b) =>
    a.employee_name < b.employee_name
      ? -1
      : a.employee_name > b.employee_name
        ? 1
        : 0
  );
  return messages;
}

/**
 * Computes minimal diff between two roster states.
 */
export function computeRosterDiff(
  input: ScheduleInput,
  beforeDays: RosterDay[],
  beforeDuties: Duty[],
  afterDays: RosterDay[],
  afterDuties: Duty[]
): CellDiff[] {
  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const brandMap = new Map(input.brands.map((b) => [b.id, b]));
  const bpMap = new Map(input.brand_processes.map((bp) => [bp.id, bp]));

  function dutyLabel(bpId: string): string {
    const bp = bpMap.get(bpId);
    if (!bp) return bpId;
    return `${brandMap.get(bp.brand_id)?.name ?? bp.brand_id} ${bp.process}`;
  }

  const bRdByKey = new Map(
    beforeDays.map((rd) => [`${rd.employee_id}::${rd.date}`, rd])
  );
  const aRdByKey = new Map(
    afterDays.map((rd) => [`${rd.employee_id}::${rd.date}`, rd])
  );

  const bDutiesByRd = new Map<string, Set<string>>();
  for (const d of beforeDuties) {
    const set = bDutiesByRd.get(d.roster_day_id) ?? new Set<string>();
    set.add(d.brand_process_id);
    bDutiesByRd.set(d.roster_day_id, set);
  }

  const aDutiesByRd = new Map<string, Set<string>>();
  for (const d of afterDuties) {
    const set = aDutiesByRd.get(d.roster_day_id) ?? new Set<string>();
    set.add(d.brand_process_id);
    aDutiesByRd.set(d.roster_day_id, set);
  }

  const allKeys = [...new Set([...bRdByKey.keys(), ...aRdByKey.keys()])].sort();
  const diffs: CellDiff[] = [];

  for (const key of allKeys) {
    const bRd = bRdByKey.get(key);
    const aRd = aRdByKey.get(key);
    const beforeStatus = bRd?.status ?? "working";
    const afterStatus = aRd?.status ?? "working";
    const bSet = bRd ? bDutiesByRd.get(bRd.id) ?? new Set<string>() : new Set<string>();
    const aSet = aRd ? aDutiesByRd.get(aRd.id) ?? new Set<string>() : new Set<string>();

    const added = [...aSet].filter((id) => !bSet.has(id)).map(dutyLabel).sort();
    const removed = [...bSet].filter((id) => !aSet.has(id)).map(dutyLabel).sort();

    if (beforeStatus !== afterStatus || added.length > 0 || removed.length > 0) {
      const [empId, date] = key.split("::");
      diffs.push({
        employee_id: empId,
        employee_name: empMap.get(empId)?.name ?? empId,
        date,
        before_status: beforeStatus,
        after_status: afterStatus,
        added_duties: added,
        removed_duties: removed,
      });
    }
  }

  return diffs;
}

/**
 * Recomputes ONLY the affected Monday–Sunday week when a leave request is approved,
 * keeping all other weeks identical so as few cells as possible move.
 */
export function previewLeaveApproval(
  input: ScheduleInput,
  currentDays: RosterDay[],
  currentDuties: Duty[],
  leave: { id: string; employee_id: string; date: string; type: "planned" | "sick" | "comp_off" }
): LeaveImpactPreview {
  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const affectedMonday = getWeekStartMonday(leave.date);
  const currentDates = [...new Set(currentDays.map((d) => d.date))].sort();
  const weeks = groupByMondayWeek(currentDates);
  const affectedWeekDates = new Set(weeks.get(affectedMonday) ?? [leave.date]);

  // Keep every cell OUTSIDE the affected week locked (unchanged)
  const lockedOutsideWeek = currentDays
    .filter((rd) => !affectedWeekDates.has(rd.date))
    .map((rd) => ({ ...rd, locked: true }));
  // Also preserve locked cells INSIDE the affected week (except the leave employee on leave.date)
  const lockedInsideWeek = currentDays.filter(
    (rd) =>
      affectedWeekDates.has(rd.date) &&
      rd.locked &&
      !(rd.employee_id === leave.employee_id && rd.date === leave.date)
  );
  const lockedAll = [...lockedOutsideWeek, ...lockedInsideWeek];
  const lockedIds = new Set(lockedAll.map((d) => d.id));
  const lockedDuties = currentDuties.filter((d) => lockedIds.has(d.roster_day_id));

  // Inject the approved leave into input copy
  const nextLeaves = input.leaves.some((l) => l.id === leave.id)
    ? input.leaves.map((l) =>
        l.id === leave.id ? { ...l, status: "approved" as const } : l
      )
    : [
        ...input.leaves,
        { ...leave, status: "approved" as const },
      ];

  const nextInput: ScheduleInput = {
    ...input,
    leaves: nextLeaves,
    locked_roster_days: lockedAll,
    locked_duties: lockedDuties,
  };

  const beforeViolations = validateRoster(input, currentDays, currentDuties);
  const result = generateRoster(nextInput);

  // Restore original lock flag for cells outside the week that weren't originally locked
  const origLockMap = new Map(currentDays.map((rd) => [rd.id, rd.locked]));
  const restoredDays = result.roster_days.map((rd) => {
    if (!affectedWeekDates.has(rd.date) && origLockMap.has(rd.id)) {
      return { ...rd, locked: origLockMap.get(rd.id)! };
    }
    return rd;
  });

  const diffs = computeRosterDiff(
    input,
    currentDays,
    currentDuties,
    restoredDays,
    result.duties
  );

  const beforeIds = new Set(beforeViolations.map((v) => v.id));
  const afterIds = new Set(result.violations.map((v) => v.id));
  const newViolations = result.violations.filter((v) => !beforeIds.has(v.id));
  const resolvedViolations = beforeViolations.filter((v) => !afterIds.has(v.id));

  const coveredByBackup = diffs
    .filter((d) => d.date === leave.date && d.added_duties.length > 0)
    .map((d) => `${d.employee_name}: ${d.added_duties.join(", ")}`);

  const messages = buildChangeMessages(input, diffs);

  return {
    leave_id: leave.id,
    employee_id: leave.employee_id,
    employee_name: empMap.get(leave.employee_id)?.name ?? leave.employee_id,
    date: leave.date,
    affected_week_monday: affectedMonday,
    diffs,
    before_hard_count: beforeViolations.filter((v) => v.severity === "hard").length,
    after_hard_count: result.hard_violations.length,
    new_violations: newViolations,
    resolved_violations: resolvedViolations,
    covered_by_backup: coveredByBackup,
    messages,
    proposed_roster_days: restoredDays,
    proposed_duties: result.duties,
  };
}

/**
 * Generates up to 3 rescue options for a specific GAP/UNDERSTAFFED violation (Section 6 #5):
 * 1. Listed backup already working with spare capacity
 * 2. Move an eligible assigned person's weekly off to another day in the same week
 * 3. Work on a weekly off for a comp-off (manager approval)
 * 4. Approval of a skilled unassigned person
 */
export function computeRescueOptions(
  input: ScheduleInput,
  rosterDays: RosterDay[],
  duties: Duty[],
  date: string,
  brandProcessId: string
): RescueOption[] {
  const options: RescueOption[] = [];
  const bp = input.brand_processes.find((p) => p.id === brandProcessId);
  if (!bp) return options;

  const brand = input.brands.find((b) => b.id === bp.brand_id);
  const brandName = brand?.name ?? bp.brand_id;
  const bpMap = new Map(input.brand_processes.map((p) => [p.id, p]));
  const rdByEmpDate = new Map(
    rosterDays.map((rd) => [`${rd.employee_id}::${rd.date}`, rd])
  );
  const approvedLeaves = new Set(
    input.leaves
      .filter((l) => l.status === "approved")
      .map((l) => `${l.employee_id}::${l.date}`)
  );

  const dutiesByRd = new Map<string, Duty[]>();
  for (const d of duties) {
    const list = dutiesByRd.get(d.roster_day_id) ?? [];
    list.push(d);
    dutiesByRd.set(d.roster_day_id, list);
  }

  function hoursUsed(empId: string, d: string): number {
    const rd = rdByEmpDate.get(`${empId}::${d}`);
    if (!rd) return 0;
    return (dutiesByRd.get(rd.id) ?? []).reduce(
      (sum, duty) => sum + (bpMap.get(duty.brand_process_id)?.effort_hours_per_person ?? 0),
      0
    );
  }

  function alreadyOnProcess(empId: string, d: string): boolean {
    const rd = rdByEmpDate.get(`${empId}::${d}`);
    if (!rd) return false;
    return (dutiesByRd.get(rd.id) ?? []).some(
      (duty) => duty.brand_process_id === brandProcessId
    );
  }

  const assigned = input.assignments.filter(
    (a) => a.brand_process_id === brandProcessId
  );
  const assignedIds = new Set(assigned.map((a) => a.employee_id));
  const targetMonday = getWeekStartMonday(date);
  const weekDates = rosterDays
    .map((rd) => rd.date)
    .filter((d) => getWeekStartMonday(d) === targetMonday);
  const uniqueWeekDates = [...new Set(weekDates)].sort();

  const baselineHardIds = new Set(
    validateRoster(input, rosterDays, duties)
      .filter((v) => v.severity === "hard")
      .map((v) => v.id)
  );

  // Simulate applying a candidate rescue option and return true only if it creates
  // zero NEW hard violations (e.g. no NO_REST, OVER_CAPACITY, ON_LEAVE, or new GAP).
  function introducesNewHardViolation(
    kind: RescueOption["kind"],
    empId: string,
    targetDate: string,
    swapDate?: string
  ): boolean {
    const simDays = rosterDays.map((rd) => ({ ...rd }));
    const simDuties = duties.map((d) => ({ ...d }));
    const targetRd = simDays.find(
      (rd) => rd.employee_id === empId && rd.date === targetDate
    );
    if (!targetRd) return true;

    if (kind === "move_weekly_off" && swapDate) {
      const swapRd = simDays.find(
        (rd) => rd.employee_id === empId && rd.date === swapDate
      );
      if (swapRd) {
        swapRd.status = "weekly_off";
        for (let i = simDuties.length - 1; i >= 0; i--) {
          if (simDuties[i].roster_day_id === swapRd.id) simDuties.splice(i, 1);
        }
      }
    }

    targetRd.status = "working";
    if (
      !simDuties.some(
        (d) => d.roster_day_id === targetRd.id && d.brand_process_id === brandProcessId
      )
    ) {
      simDuties.push({
        id: `sim-${targetRd.id}-${brandProcessId}`,
        roster_day_id: targetRd.id,
        brand_process_id: brandProcessId,
        is_cover: true,
        reason: "Simulation",
      });
    }

    const simInput: ScheduleInput =
      kind === "work_off_comp_off"
        ? {
            ...input,
            approved_extra_work_keys: [
              ...(input.approved_extra_work_keys ?? []),
              `${empId}::${targetDate}`,
            ],
          }
        : input;

    const after = validateRoster(simInput, simDays, simDuties).filter(
      (v) => v.severity === "hard"
    );
    return after.some((v) => !baselineHardIds.has(v.id));
  }

  // Option 1: Listed backup working today with spare capacity
  for (const asg of assigned.filter((a) => a.role === "backup")) {
    const emp = input.employees.find((e) => e.id === asg.employee_id);
    if (!emp || !emp.active) continue;
    if (!emp.skills.includes(bp.process)) continue;
    if (!shiftCoversWindow(emp.shift_start, emp.shift_end, bp.window_start, bp.window_end))
      continue;
    if (alreadyOnProcess(emp.id, date)) continue;
    const rd = rdByEmpDate.get(`${emp.id}::${date}`);
    if (!rd || rd.status !== "working") continue;
    const used = hoursUsed(emp.id, date);
    if (used + bp.effort_hours_per_person > emp.daily_capacity_hours + 1e-9) continue;
    if (introducesNewHardViolation("listed_backup", emp.id, date)) continue;

    options.push({
      id: `rescue-backup-${emp.id}-${date}-${brandProcessId}`,
      kind: "listed_backup",
      title: `Assign backup ${emp.name}`,
      employee_id: emp.id,
      employee_name: emp.name,
      date,
      brand_process_id: brandProcessId,
      side_effects: `Uses ${used + bp.effort_hours_per_person}h / ${emp.daily_capacity_hours}h on ${formatShortDate(date)}.`,
      creates_new_hard_violation: false,
    });
    if (options.length >= 3) return options;
  }

  // Option 2: Move a weekly off inside the same week (only if no new hard violation)
  for (const asg of assigned) {
    const emp = input.employees.find((e) => e.id === asg.employee_id);
    if (!emp || !emp.active) continue;
    if (!emp.skills.includes(bp.process)) continue;
    if (!shiftCoversWindow(emp.shift_start, emp.shift_end, bp.window_start, bp.window_end))
      continue;
    if (approvedLeaves.has(`${emp.id}::${date}`)) continue;
    const rd = rdByEmpDate.get(`${emp.id}::${date}`);
    if (!rd || rd.status !== "weekly_off" || rd.locked) continue;

    const validSwapDate = uniqueWeekDates.find((d) => {
      if (d === date) return false;
      const otherRd = rdByEmpDate.get(`${emp.id}::${d}`);
      if (!otherRd || otherRd.status !== "working" || otherRd.locked) return false;
      return !introducesNewHardViolation("move_weekly_off", emp.id, date, d);
    });

    if (validSwapDate) {
      options.push({
        id: `rescue-move-${emp.id}-${date}-${validSwapDate}-${brandProcessId}`,
        kind: "move_weekly_off",
        title: `Move ${emp.name}'s off day to ${formatShortDate(validSwapDate)}`,
        employee_id: emp.id,
        employee_name: emp.name,
        date,
        brand_process_id: brandProcessId,
        swap_to_date: validSwapDate,
        side_effects: `${emp.name} works ${formatShortDate(date)} and rests on ${formatShortDate(validSwapDate)}.`,
        creates_new_hard_violation: false,
      });
      if (options.length >= 3) return options;
    }

    // Option 3: Work on weekly off for 1 comp-off (only if NO_REST & capacity stay valid)
    if (!introducesNewHardViolation("work_off_comp_off", emp.id, date)) {
      options.push({
        id: `rescue-comp-${emp.id}-${date}-${brandProcessId}`,
        kind: "work_off_comp_off",
        title: `Ask ${emp.name} to work off day (comp-off)`,
        employee_id: emp.id,
        employee_name: emp.name,
        date,
        brand_process_id: brandProcessId,
        side_effects: `Earns 1 comp-off for ${emp.name}. Rest-day rule still stays valid.`,
        creates_new_hard_violation: false,
      });
      if (options.length >= 3) return options;
    }
  }

  // Option 4: Skilled unassigned person (manager approval required)
  const skilledUnassigned = input.employees.filter((emp) => {
    if (!emp.active || assignedIds.has(emp.id)) return false;
    if (!emp.skills.includes(bp.process)) return false;
    if (!shiftCoversWindow(emp.shift_start, emp.shift_end, bp.window_start, bp.window_end))
      return false;
    if (approvedLeaves.has(`${emp.id}::${date}`)) return false;
    const rd = rdByEmpDate.get(`${emp.id}::${date}`);
    if (!rd || rd.status !== "working") return false;
    if (alreadyOnProcess(emp.id, date)) return false;
    return hoursUsed(emp.id, date) + bp.effort_hours_per_person <= emp.daily_capacity_hours + 1e-9;
  });

  for (const emp of skilledUnassigned) {
    if (introducesNewHardViolation("assign_skilled_unassigned", emp.id, date)) continue;
    options.push({
      id: `rescue-unassigned-${emp.id}-${date}-${brandProcessId}`,
      kind: "assign_skilled_unassigned",
      title: `Approve unassigned ${emp.name} (${bp.process} skill)`,
      employee_id: emp.id,
      employee_name: emp.name,
      date,
      brand_process_id: brandProcessId,
      side_effects: `Not currently assigned to ${brandName} ${bp.process}. Manager approval assigns them as cover for ${formatShortDate(date)}.`,
      creates_new_hard_violation: false,
    });
    if (options.length >= 3) return options;
  }

  return options.slice(0, 3);
}
