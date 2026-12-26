import {
  addDays,
  formatShortDate,
  getDaysInMonth,
  getWeekday,
  groupByMondayWeek,
  shiftCoversWindow,
} from "./dates";
import { buildMonthlyDemand } from "./demand";
import type { Duty, RosterDay } from "@/lib/data/types";
import type { CompOffEarned, ScheduleInput, Violation } from "./types";

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function computeCompOffsEarned(
  input: ScheduleInput,
  rosterDays: RosterDay[],
  duties: Duty[]
): CompOffEarned[] {
  const holidayMap = new Map(input.holidays.map((h) => [h.date, h.name]));
  const approvedExtraSet = new Set(input.approved_extra_work_keys ?? []);
  const dutiesByDayId = new Map<string, Duty[]>();

  for (const d of duties) {
    const list = dutiesByDayId.get(d.roster_day_id) ?? [];
    list.push(d);
    dutiesByDayId.set(d.roster_day_id, list);
  }

  const earned: CompOffEarned[] = [];
  const sortedDays = [...rosterDays].sort((a, b) =>
    a.date === b.date ? cmp(a.employee_id, b.employee_id) : cmp(a.date, b.date)
  );

  for (const rd of sortedDays) {
    const dayDuties = dutiesByDayId.get(rd.id) ?? [];
    if (rd.status !== "working" || dayDuties.length === 0) continue;

    const holidayName = holidayMap.get(rd.date);
    const extraKey = `${rd.employee_id}::${rd.date}`;

    if (holidayName) {
      earned.push({
        employee_id: rd.employee_id,
        date: rd.date,
        reason: `Worked on public holiday (${holidayName}) on ${formatShortDate(rd.date)}.`,
      });
    } else if (approvedExtraSet.has(extraKey)) {
      earned.push({
        employee_id: rd.employee_id,
        date: rd.date,
        reason: `Approved work on weekly off (${formatShortDate(rd.date)}).`,
      });
    }
  }

  return earned;
}

/**
 * Pure validator checking every hard and soft rule from Section 4.
 * Deterministic ordering of violations.
 */
export function validateRoster(
  input: ScheduleInput,
  rosterDays: RosterDay[],
  duties: Duty[],
  precomputedDemand?: import("./types").DemandItem[]
): Violation[] {
  const violations: Violation[] = [];
  const demand = precomputedDemand ?? buildMonthlyDemand(input);
  const monthDays = getDaysInMonth(input.month);
  const monthDaySet = new Set(monthDays);

  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const brandMap = new Map(input.brands.map((b) => [b.id, b]));
  const bpMap = new Map(input.brand_processes.map((bp) => [bp.id, bp]));
  const holidaySet = new Set(input.holidays.map((h) => h.date));
  const approvedExtraSet = new Set(input.approved_extra_work_keys ?? []);

  const approvedLeaveSet = new Set<string>();
  for (const l of input.leaves) {
    if (l.status === "approved") {
      approvedLeaveSet.add(`${l.employee_id}::${l.date}`);
    }
  }

  const rdById = new Map<string, RosterDay>();
  const rdByEmpDate = new Map<string, RosterDay>();
  for (const rd of rosterDays) {
    rdById.set(rd.id, rd);
    rdByEmpDate.set(`${rd.employee_id}::${rd.date}`, rd);
  }

  const dutiesByBpDate = new Map<string, { duty: Duty; employee_id: string }[]>();
  const dutiesByEmpDate = new Map<string, Duty[]>();
  const hoursByEmpDate = new Map<string, number>();

  for (const duty of duties) {
    const rd = rdById.get(duty.roster_day_id);
    if (!rd) continue;
    const emp = empMap.get(rd.employee_id);
    const bp = bpMap.get(duty.brand_process_id);
    const empName = emp?.name ?? rd.employee_id;
    const brandName = bp ? brandMap.get(bp.brand_id)?.name ?? bp.brand_id : duty.brand_process_id;

    // Group for demand coverage
    const bpDateKey = `${duty.brand_process_id}::${rd.date}`;
    const bpList = dutiesByBpDate.get(bpDateKey) ?? [];
    bpList.push({ duty, employee_id: rd.employee_id });
    dutiesByBpDate.set(bpDateKey, bpList);

    // Group for employee daily checks
    const empDateKey = `${rd.employee_id}::${rd.date}`;
    const eList = dutiesByEmpDate.get(empDateKey) ?? [];
    eList.push(duty);
    dutiesByEmpDate.set(empDateKey, eList);

    if (bp) {
      hoursByEmpDate.set(
        empDateKey,
        (hoursByEmpDate.get(empDateKey) ?? 0) + bp.effort_hours_per_person
      );
    }

    // Hard rule: ON_LEAVE (approved leave or non-working status: holiday, weekly_off, leave, comp_off)
    if (approvedLeaveSet.has(empDateKey) || rd.status !== "working") {
      const statusText =
        rd.status === "holiday"
          ? "a holiday"
          : rd.status === "weekly_off"
            ? "a weekly off"
            : rd.status === "comp_off"
              ? "comp-off"
              : "approved leave";
      violations.push({
        id: `v-on-leave-${rd.employee_id}-${rd.date}-${duty.brand_process_id}`,
        severity: "hard",
        code: "ON_LEAVE",
        date: rd.date,
        brand_id: bp?.brand_id,
        brand_process_id: duty.brand_process_id,
        employee_id: rd.employee_id,
        message: `${empName} is assigned to ${brandName} ${bp?.process ?? ""} on ${formatShortDate(rd.date)}, which is ${statusText}.`,
      });
    }

    // Hard rule: NO_SKILL
    if (emp && bp && !emp.skills.includes(bp.process)) {
      violations.push({
        id: `v-no-skill-${rd.employee_id}-${rd.date}-${duty.brand_process_id}`,
        severity: "hard",
        code: "NO_SKILL",
        date: rd.date,
        brand_id: bp.brand_id,
        brand_process_id: bp.id,
        employee_id: emp.id,
        message: `${empName} does not have the ${bp.process} skill needed for ${brandName} on ${formatShortDate(rd.date)}.`,
      });
    }

    // Hard rule: SHIFT_MISMATCH
    if (
      emp &&
      bp &&
      !shiftCoversWindow(emp.shift_start, emp.shift_end, bp.window_start, bp.window_end)
    ) {
      violations.push({
        id: `v-shift-${rd.employee_id}-${rd.date}-${duty.brand_process_id}`,
        severity: "hard",
        code: "SHIFT_MISMATCH",
        date: rd.date,
        brand_id: bp.brand_id,
        brand_process_id: bp.id,
        employee_id: emp.id,
        message: `${empName}'s shift (${emp.shift_start}–${emp.shift_end}) does not cover ${brandName} ${bp.process} (${bp.window_start}–${bp.window_end}) on ${formatShortDate(rd.date)}.`,
      });
    }
  }

  // Hard rule: OVER_CAPACITY
  for (const [empDateKey, totalHours] of hoursByEmpDate.entries()) {
    const [empId, date] = empDateKey.split("::");
    const emp = empMap.get(empId);
    if (!emp || !monthDaySet.has(date)) continue;
    if (totalHours > emp.daily_capacity_hours + 1e-9) {
      violations.push({
        id: `v-over-cap-${empId}-${date}`,
        severity: "hard",
        code: "OVER_CAPACITY",
        date,
        employee_id: empId,
        message: `${emp.name} is scheduled for ${totalHours.toFixed(1)}h on ${formatShortDate(date)}, over their ${emp.daily_capacity_hours}h daily capacity.`,
      });
    }
  }

  // Hard rules: GAP and UNDERSTAFFED
  for (const item of demand) {
    const key = `${item.brand_process_id}::${item.date}`;
    const assigned = dutiesByBpDate.get(key) ?? [];
    const uniqueEmps = new Set(assigned.map((a) => a.employee_id));
    const count = uniqueEmps.size;

    if (count === 0) {
      violations.push({
        id: `v-gap-${item.brand_process_id}-${item.date}`,
        severity: "hard",
        code: "GAP",
        date: item.date,
        brand_id: item.brand_id,
        brand_process_id: item.brand_process_id,
        message: `Nobody can cover ${item.brand_name} ${item.process} on ${formatShortDate(item.date)}.`,
      });
    } else if (count < item.min_staff) {
      violations.push({
        id: `v-under-${item.brand_process_id}-${item.date}`,
        severity: "hard",
        code: "UNDERSTAFFED",
        date: item.date,
        brand_id: item.brand_id,
        brand_process_id: item.brand_process_id,
        message: `${item.brand_name} ${item.process} has ${count} of ${item.min_staff} required people on ${formatShortDate(item.date)}.`,
      });
    }
  }

  // Combine previous roster days with current month days for rest & full-week off checks
  const allRdByEmpDate = new Map<string, RosterDay>();
  for (const prev of input.previous_roster_days ?? []) {
    allRdByEmpDate.set(`${prev.employee_id}::${prev.date}`, prev);
  }
  for (const rd of rosterDays) {
    allRdByEmpDate.set(`${rd.employee_id}::${rd.date}`, rd);
  }

  const allDatesSet = new Set<string>(monthDays);
  for (const prev of input.previous_roster_days ?? []) {
    allDatesSet.add(prev.date);
  }
  const allDatesSorted = [...allDatesSet].sort();
  const weeks = groupByMondayWeek(allDatesSorted);

  const activeEmployees = [...input.employees]
    .filter((e) => e.active)
    .sort((a, b) => cmp(a.id, b.id));

  // Track Sunday/holiday duty count per employee for soft fairness rule
  const sunHolCounts: { employee_id: string; name: string; count: number }[] = [];

  for (const emp of activeEmployees) {
    // Hard rule: NO_REST (more than 6 consecutive working days)
    let streak = 0;
    let prevDate: string | null = null;
    for (const date of allDatesSorted) {
      if (prevDate && addDays(prevDate, 1) !== date) {
        streak = 0;
      }
      prevDate = date;
      const rd = allRdByEmpDate.get(`${emp.id}::${date}`);
      const isWorking =
        rd?.status === "working" ||
        (dutiesByEmpDate.get(`${emp.id}::${date}`)?.length ?? 0) > 0;

      if (isWorking) {
        streak++;
        if (streak > 6 && monthDaySet.has(date)) {
          violations.push({
            id: `v-no-rest-${emp.id}-${date}`,
            severity: "hard",
            code: "NO_REST",
            date,
            employee_id: emp.id,
            message: `${emp.name} is scheduled for ${streak} days in a row by ${formatShortDate(date)} (maximum is 6).`,
          });
        }
      } else {
        streak = 0;
      }
    }

    // Hard rule: OFFS_SHORT & Soft rule: PREFERRED_OFF_MISSED (full Monday–Sunday weeks only)
    for (const [monday, weekDates] of weeks.entries()) {
      if (weekDates.length !== 7) continue;
      // Only check weeks that touch the target month
      if (!weekDates.some((d) => monthDaySet.has(d))) continue;

      let offsCount = 0;
      let gotPreferred = emp.preferred_off_days.length === 0;

      for (const date of weekDates) {
        const rd = allRdByEmpDate.get(`${emp.id}::${date}`);
        const isOff =
          !rd ||
          rd.status === "weekly_off" ||
          rd.status === "holiday" ||
          rd.status === "leave" ||
          rd.status === "comp_off" ||
          approvedExtraSet.has(`${emp.id}::${date}`);

        if (isOff) {
          offsCount++;
          if (emp.preferred_off_days.includes(getWeekday(date))) {
            gotPreferred = true;
          }
        }
      }

      if (offsCount < emp.offs_per_week) {
        violations.push({
          id: `v-offs-short-${emp.id}-${monday}`,
          severity: "hard",
          code: "OFFS_SHORT",
          date: monday,
          employee_id: emp.id,
          message: `${emp.name} has ${offsCount} off day${offsCount === 1 ? "" : "s"} in the week of ${formatShortDate(monday)} (needs ${emp.offs_per_week}).`,
        });
      }

      if (!gotPreferred) {
        violations.push({
          id: `v-pref-off-${emp.id}-${monday}`,
          severity: "soft",
          code: "PREFERRED_OFF_MISSED",
          date: monday,
          employee_id: emp.id,
          message: `${emp.name} missed their preferred off day in the week of ${formatShortDate(monday)}.`,
        });
      }
    }

    // Count Sunday/holiday working days for fairness warning
    let shCount = 0;
    for (const date of monthDays) {
      const rd = rdByEmpDate.get(`${emp.id}::${date}`);
      const hasDuty = (dutiesByEmpDate.get(`${emp.id}::${date}`)?.length ?? 0) > 0;
      if (hasDuty && (getWeekday(date) === 0 || holidaySet.has(date))) {
        shCount++;
      } else if (
        rd?.status === "working" &&
        hasDuty &&
        (getWeekday(date) === 0 || holidaySet.has(date))
      ) {
        // already counted above
      }
    }
    sunHolCounts.push({ employee_id: emp.id, name: emp.name, count: shCount });
  }

  // Soft rule: UNEVEN_SUNDAY_HOLIDAY_WORK
  if (sunHolCounts.length >= 2) {
    const counts = sunHolCounts.map((s) => s.count);
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    if (max - min >= 2) {
      const busiest = sunHolCounts.find((s) => s.count === max)!;
      violations.push({
        id: `v-uneven-sh-${input.month}`,
        severity: "soft",
        code: "UNEVEN_SUNDAY_HOLIDAY_WORK",
        employee_id: busiest.employee_id,
        message: `Sunday and holiday work is uneven in ${input.month}: ${busiest.name} worked ${max} days while others worked ${min}.`,
      });
    }
  }

  // Soft rule: BACKUP_CHANGED_OFTEN
  const backupPeopleByBp = new Map<string, Set<string>>();
  for (const duty of duties) {
    if (!duty.is_cover) continue;
    const rd = rdById.get(duty.roster_day_id);
    if (!rd || !monthDaySet.has(rd.date)) continue;
    const set = backupPeopleByBp.get(duty.brand_process_id) ?? new Set<string>();
    set.add(rd.employee_id);
    backupPeopleByBp.set(duty.brand_process_id, set);
  }
  for (const [bpId, emps] of backupPeopleByBp.entries()) {
    if (emps.size >= 2) {
      const bp = bpMap.get(bpId);
      const brandName = bp ? brandMap.get(bp.brand_id)?.name ?? bp.brand_id : bpId;
      violations.push({
        id: `v-backup-churn-${bpId}`,
        severity: "soft",
        code: "BACKUP_CHANGED_OFTEN",
        brand_id: bp?.brand_id,
        brand_process_id: bpId,
        message: `${brandName} ${bp?.process ?? ""} was covered by ${emps.size} different backups in ${input.month}.`,
      });
    }
  }

  // Sort deterministically: hard first, then by date, code, id
  violations.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === "hard" ? -1 : 1;
    const da = a.date ?? "";
    const db = b.date ?? "";
    if (da !== db) return cmp(da, db);
    if (a.code !== b.code) return cmp(a.code, b.code);
    return cmp(a.id, b.id);
  });

  return violations;
}
