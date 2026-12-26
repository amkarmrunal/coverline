import {
  formatShortDate,
  getDaysInMonth,
  getWeekday,
  groupByMondayWeek,
  shiftCoversWindow,
} from "./dates";
import { buildMonthlyDemand } from "./demand";
import { computeCompOffsEarned, validateRoster } from "./validator";
import type {
  Assignment,
  Duty,
  Employee,
  Roster,
  RosterDay,
  RosterDayStatus,
} from "@/lib/data/types";
import type { DemandItem, ScheduleInput, ScheduleResult } from "./types";

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function makeRdId(rosterId: string, employeeId: string, date: string): string {
  return `rd-${rosterId}-${employeeId}-${date}`;
}

function makeDutyId(rosterDayId: string, brandProcessId: string): string {
  return `duty-${rosterDayId}-${brandProcessId}`;
}

function isUnavailableOnDate(
  input: ScheduleInput,
  employeeId: string,
  date: string
): { unavailable: boolean; note: string } {
  const wd = getWeekday(date);
  for (const u of input.unavailability) {
    if (u.employee_id !== employeeId) continue;
    if (u.date === date) {
      return {
        unavailable: true,
        note: u.note || `Marked unavailable on ${formatShortDate(date)}.`,
      };
    }
    if (u.weekday === wd) {
      return {
        unavailable: true,
        note: u.note || `Recurring unavailability.`,
      };
    }
  }
  return { unavailable: false, note: "" };
}

function hasSkillAndShift(emp: Employee, demandItem: DemandItem): boolean {
  return (
    emp.active &&
    emp.skills.includes(demandItem.process) &&
    shiftCoversWindow(
      emp.shift_start,
      emp.shift_end,
      demandItem.window_start,
      demandItem.window_end
    )
  );
}

/**
 * Pure deterministic scheduler implementing the 6-step pipeline from Section 5:
 * 1. Demand
 * 2. Availability (leaves, unavailability, locked cells)
 * 3. Weekly offs (lowest cost)
 * 4. Duties (hardest demand first; primary -> ranked backup -> visible gap)
 * 5. Repair (move a weekly off within the same week if it removes a gap with no new hard violations)
 * 6. Validate (whole roster)
 */
export function generateRoster(input: ScheduleInput): ScheduleResult {
  const rosterId = input.roster_id ?? `roster-${input.month}-v${input.version ?? 1}`;
  const monthDays = getDaysInMonth(input.month);
  const monthDaySet = new Set(monthDays);
  const holidayMap = new Map(input.holidays.map((h) => [h.date, h.name]));
  const empMap = new Map(input.employees.map((e) => [e.id, e]));
  const brandMap = new Map(input.brands.map((b) => [b.id, b]));
  const bpMap = new Map(input.brand_processes.map((bp) => [bp.id, bp]));
  const activeEmployees = [...input.employees]
    .filter((e) => e.active)
    .sort((a, b) => cmp(a.id, b.id));

  // Step 1: Demand
  const demand = buildMonthlyDemand(input);
  const demandByDate = new Map<string, DemandItem[]>();
  for (const item of demand) {
    const list = demandByDate.get(item.date) ?? [];
    list.push(item);
    demandByDate.set(item.date, list);
  }

  // Index assignments by brand_process_id and employee_id (deterministic order)
  const assignmentsByBp = new Map<string, Assignment[]>();
  const assignmentsByEmp = new Map<string, Assignment[]>();
  const sortedAssignments = [...input.assignments].sort((a, b) =>
    a.priority === b.priority ? cmp(a.id, b.id) : a.priority - b.priority
  );
  for (const asg of sortedAssignments) {
    const bpList = assignmentsByBp.get(asg.brand_process_id) ?? [];
    bpList.push(asg);
    assignmentsByBp.set(asg.brand_process_id, bpList);

    const empList = assignmentsByEmp.get(asg.employee_id) ?? [];
    empList.push(asg);
    assignmentsByEmp.set(asg.employee_id, empList);
  }

  // Index approved leaves
  const approvedLeaveMap = new Map<string, { type: "planned" | "sick" | "comp_off" }>();
  for (const l of input.leaves) {
    if (l.status === "approved") {
      approvedLeaveMap.set(`${l.employee_id}::${l.date}`, { type: l.type });
    }
  }

  // Index locked cells & their duties
  const lockedRdMap = new Map<string, RosterDay>();
  const lockedDutiesByRdId = new Map<string, Duty[]>();
  for (const lrd of input.locked_roster_days ?? []) {
    if (!monthDaySet.has(lrd.date)) continue;
    lockedRdMap.set(`${lrd.employee_id}::${lrd.date}`, lrd);
  }
  for (const ld of input.locked_duties ?? []) {
    const list = lockedDutiesByRdId.get(ld.roster_day_id) ?? [];
    list.push(ld);
    lockedDutiesByRdId.set(ld.roster_day_id, list);
  }

  // Step 2: Availability — initialize roster days
  const rdByEmpDate = new Map<string, RosterDay>();
  const rdById = new Map<string, RosterDay>();
  const fixedUnavailable = new Set<string>();

  function setRd(key: string, rd: RosterDay) {
    rdByEmpDate.set(key, rd);
    rdById.set(rd.id, rd);
  }

  for (const emp of activeEmployees) {
    for (const date of monthDays) {
      const key = `${emp.id}::${date}`;
      const locked = lockedRdMap.get(key);
      if (locked) {
        setRd(key, {
          ...locked,
          roster_id: rosterId,
          locked: true,
        });
        fixedUnavailable.add(key);
        continue;
      }

      const leave = approvedLeaveMap.get(key);
      if (leave) {
        const status: RosterDayStatus = leave.type === "comp_off" ? "comp_off" : "leave";
        setRd(key, {
          id: makeRdId(rosterId, emp.id, date),
          roster_id: rosterId,
          employee_id: emp.id,
          date,
          status,
          locked: false,
          reason:
            leave.type === "comp_off"
              ? `Approved comp-off leave on ${formatShortDate(date)}.`
              : `Approved ${leave.type} leave on ${formatShortDate(date)}.`,
        });
        fixedUnavailable.add(key);
        continue;
      }

      const unavail = isUnavailableOnDate(input, emp.id, date);
      if (unavail.unavailable) {
        setRd(key, {
          id: makeRdId(rosterId, emp.id, date),
          roster_id: rosterId,
          employee_id: emp.id,
          date,
          status: "weekly_off",
          locked: false,
          reason: unavail.note,
        });
        fixedUnavailable.add(key);
        continue;
      }

      setRd(key, {
        id: makeRdId(rosterId, emp.id, date),
        roster_id: rosterId,
        employee_id: emp.id,
        date,
        status: "working",
        locked: false,
        reason: "",
      });
    }
  }

  // Helper: estimate an employee's required primary workload hours on a date,
  // excluding a specific demand item if they are already a primary owner on it.
  function estimatePrimaryLoadOnDate(
    empId: string,
    date: string,
    excludeBpId?: string
  ): number {
    const empAsgs = assignmentsByEmp.get(empId) ?? [];
    if (empAsgs.length === 0) return 0;
    const dayDemand = demandByDate.get(date) ?? [];
    if (dayDemand.length === 0) return 0;

    let hours = 0;
    for (const item of dayDemand) {
      if (item.brand_process_id === excludeBpId) continue;
      const isPrimary = empAsgs.some(
        (a) => a.brand_process_id === item.brand_process_id && a.role === "primary"
      );
      if (isPrimary) {
        hours += item.effort_hours_per_person;
      }
    }
    return hours;
  }

  // Helper: count eligible assigned employees for a demand item on a date,
  // checking working status, skill, shift, AND spare daily capacity after their own primary load.
  function countEligibleForDemand(item: DemandItem, excludeEmpId?: string): number {
    const asgs = assignmentsByBp.get(item.brand_process_id) ?? [];
    const eligible = new Set<string>();
    for (const a of asgs) {
      if (a.employee_id === excludeEmpId) continue;
      const emp = empMap.get(a.employee_id);
      if (!emp || !hasSkillAndShift(emp, item)) continue;
      const rd = rdByEmpDate.get(`${emp.id}::${item.date}`);
      if (!rd || rd.status !== "working") continue;
      const loadExcludingThis = estimatePrimaryLoadOnDate(
        emp.id,
        item.date,
        a.role === "primary" ? item.brand_process_id : undefined
      );
      if (loadExcludingThis + item.effort_hours_per_person <= emp.daily_capacity_hours + 1e-9) {
        eligible.add(emp.id);
      }
    }
    return eligible.size;
  }

  // Step 3: Weekly offs — lowest cost per employee per Monday–Sunday week
  const weeks = groupByMondayWeek(monthDays);
  const podOffCountByDate = new Map<string, number>();

  for (const [, weekDates] of weeks.entries()) {
    const isFullWeek = weekDates.length === 7;
    if (!isFullWeek) continue;

    // Seed podOffCountByDate with already-fixed offs (leaves/unavail/locked offs)
    for (const emp of activeEmployees) {
      for (const date of weekDates) {
        const rd = rdByEmpDate.get(`${emp.id}::${date}`);
        if (rd && rd.status !== "working") {
          const pk = `${emp.pod_id}::${date}`;
          podOffCountByDate.set(pk, (podOffCountByDate.get(pk) ?? 0) + 1);
        }
      }
    }

    for (const emp of activeEmployees) {
      let existingOffs = 0;
      const candidates: string[] = [];

      for (const date of weekDates) {
        const key = `${emp.id}::${date}`;
        const rd = rdByEmpDate.get(key)!;
        if (rd.status !== "working") {
          existingOffs++;
        } else if (!rd.locked) {
          candidates.push(date);
        }
      }

      const offsNeeded = Math.max(0, emp.offs_per_week - existingOffs);
      if (offsNeeded === 0 || candidates.length === 0) continue;

      const empAsgs = assignmentsByEmp.get(emp.id) ?? [];
      const empBpIds = new Set(empAsgs.map((a) => a.brand_process_id));

      for (let i = 0; i < offsNeeded; i++) {
        let bestDate: string | null = null;
        let bestCost = Number.POSITIVE_INFINITY;
        let bestReason = "";

        for (const date of candidates) {
          const rd = rdByEmpDate.get(`${emp.id}::${date}`)!;
          if (rd.status !== "working") continue;

          let cost = 0;
          let leavesGap = false;
          let leavesUnderstaffed = false;

          // Highest cost: leaves a brand process short or completely uncovered (capacity-aware)
          // Also penalize taking the same day off as an owner/backup pair on a required process
          const dayDemand = demandByDate.get(date) ?? [];
          for (const item of dayDemand) {
            if (!empBpIds.has(item.brand_process_id)) continue;
            if (!hasSkillAndShift(emp, item)) continue;
            const remaining = countEligibleForDemand(item, emp.id);
            if (remaining === 0) {
              cost += 1000;
              leavesGap = true;
            } else if (remaining < item.min_staff) {
              cost += 400;
              leavesUnderstaffed = true;
            }

            // Avoid giving an owner and their backup the same day off
            const peers = assignmentsByBp.get(item.brand_process_id) ?? [];
            const anyPeerOff = peers.some((p) => {
              if (p.employee_id === emp.id) return false;
              const peerRd = rdByEmpDate.get(`${p.employee_id}::${date}`);
              return !peerRd || peerRd.status !== "working";
            });
            if (anyPeerOff) {
              cost += 300;
            }
          }

          // Medium cost: missing preferred off day
          const isPreferred = emp.preferred_off_days.includes(getWeekday(date));
          if (!isPreferred && emp.preferred_off_days.length > 0) {
            cost += 50;
          }

          // Low cost: too many people off in the same pod on the same day
          const pk = `${emp.pod_id}::${date}`;
          cost += (podOffCountByDate.get(pk) ?? 0) * 10;

          if (cost < bestCost) {
            bestCost = cost;
            bestDate = date;
            if (isPreferred && !leavesGap && !leavesUnderstaffed) {
              bestReason = `Weekly off on preferred day (${formatShortDate(date)}).`;
            } else if (leavesGap) {
              bestReason = `Weekly off assigned on ${formatShortDate(date)} (no alternative left full cover).`;
            } else if (isPreferred) {
              bestReason = `Weekly off on preferred day (${formatShortDate(date)}).`;
            } else {
              bestReason = `Weekly off on ${formatShortDate(date)} to keep client coverage continuous.`;
            }
          }
        }

        if (bestDate) {
          const rd = rdByEmpDate.get(`${emp.id}::${bestDate}`)!;
          rd.status = "weekly_off";
          rd.reason = bestReason;
          const pk = `${emp.pod_id}::${bestDate}`;
          podOffCountByDate.set(pk, (podOffCountByDate.get(pk) ?? 0) + 1);
        }
      }
    }
  }

  // Step 3b: Enforce mandatory rest (max 6 consecutive working days, NO_REST)
  // including across month boundaries via previous_roster_days and partial weeks.
  // Also penalize days where giving an off leaves a brand uncovered.
  const prevRdByEmpDate = new Map<string, RosterDay>();
  for (const p of input.previous_roster_days ?? []) {
    prevRdByEmpDate.set(`${p.employee_id}::${p.date}`, p);
  }
  const allMonthAndPrevDates = [
    ...new Set([...monthDays, ...(input.previous_roster_days ?? []).map((p) => p.date)]),
  ].sort();

  function enforceMaxSixStreak() {
    for (const emp of activeEmployees) {
      const empAsgs = assignmentsByEmp.get(emp.id) ?? [];
      const empBpIds = new Set(empAsgs.map((a) => a.brand_process_id));

      let streakDates: string[] = [];
      for (const date of allMonthAndPrevDates) {
        const rd =
          rdByEmpDate.get(`${emp.id}::${date}`) ??
          prevRdByEmpDate.get(`${emp.id}::${date}`);
        const isWorking = rd?.status === "working";
        if (!isWorking) {
          streakDates = [];
          continue;
        }

        streakDates.push(date);
        if (streakDates.length > 6) {
          const windowCandidates = streakDates.filter((d) => {
            const r = rdByEmpDate.get(`${emp.id}::${d}`);
            return r && !r.locked && r.status === "working";
          });

          let bestDate: string | null = null;
          let bestCost = Number.POSITIVE_INFINITY;
          for (const candDate of windowCandidates) {
            let cost = 0;
            const dayDemand = demandByDate.get(candDate) ?? [];
            for (const item of dayDemand) {
              if (!empBpIds.has(item.brand_process_id)) continue;
              if (!hasSkillAndShift(emp, item)) continue;
              const remaining = countEligibleForDemand(item, emp.id);
              if (remaining === 0) cost += 1000;
              else if (remaining < item.min_staff) cost += 400;
              const peers = assignmentsByBp.get(item.brand_process_id) ?? [];
              const anyPeerOff = peers.some((p) => {
                if (p.employee_id === emp.id) return false;
                const peerRd = rdByEmpDate.get(`${p.employee_id}::${candDate}`);
                return !peerRd || peerRd.status !== "working";
              });
              if (anyPeerOff) cost += 300;
            }
            if (!emp.preferred_off_days.includes(getWeekday(candDate))) {
              cost += 50;
            }
            const pk = `${emp.pod_id}::${candDate}`;
            cost += (podOffCountByDate.get(pk) ?? 0) * 10;
            if (cost <= bestCost) {
              bestCost = cost;
              bestDate = candDate;
            }
          }

          if (bestDate) {
            const rdOff = rdByEmpDate.get(`${emp.id}::${bestDate}`)!;
            rdOff.status = "weekly_off";
            rdOff.reason = `Mandatory rest day on ${formatShortDate(bestDate)} to prevent working more than 6 days in a row.`;
            const pk = `${emp.pod_id}::${bestDate}`;
            podOffCountByDate.set(pk, (podOffCountByDate.get(pk) ?? 0) + 1);
            const idx = streakDates.indexOf(bestDate);
            streakDates = streakDates.slice(idx + 1);
          }
        }
      }
    }
  }

  enforceMaxSixStreak();

  // Helper: assign duties for all dates using current rdByEmpDate statuses
  function assignAllDuties(): Duty[] {
    const allDuties: Duty[] = [];
    const totalHoursByEmp = new Map<string, number>();
    const sunHolCountByEmp = new Map<string, number>();

    for (const date of monthDays) {
      const dayDuties: Duty[] = [];
      const hoursTodayByEmp = new Map<string, number>();
      const assignedByBp = new Map<string, Set<string>>();

      // 1) Preserve locked duties first
      for (const emp of activeEmployees) {
        const key = `${emp.id}::${date}`;
        const rd = rdByEmpDate.get(key)!;
        if (!rd.locked) continue;
        const lockedSource = lockedRdMap.get(key);
        const lockedDuties = lockedSource
          ? lockedDutiesByRdId.get(lockedSource.id) ?? []
          : [];

        for (const ld of lockedDuties) {
          const bp = bpMap.get(ld.brand_process_id);
          const cloned: Duty = {
            ...ld,
            id: makeDutyId(rd.id, ld.brand_process_id),
            roster_day_id: rd.id,
          };
          dayDuties.push(cloned);
          const set = assignedByBp.get(ld.brand_process_id) ?? new Set<string>();
          set.add(emp.id);
          assignedByBp.set(ld.brand_process_id, set);
          if (bp) {
            hoursTodayByEmp.set(
              emp.id,
              (hoursTodayByEmp.get(emp.id) ?? 0) + bp.effort_hours_per_person
            );
            totalHoursByEmp.set(
              emp.id,
              (totalHoursByEmp.get(emp.id) ?? 0) + bp.effort_hours_per_person
            );
          }
        }
      }

      // 2) Sort hardest demand first (precompute eligible count once per item)
      const dayDemand = [...(demandByDate.get(date) ?? [])]
        .map((item) => ({ item, elig: countEligibleForDemand(item) }))
        .sort((a, b) => {
          if (a.elig !== b.elig) return a.elig - b.elig;
          return cmp(a.item.brand_process_id, b.item.brand_process_id);
        })
        .map((x) => x.item);

      const isSundayOrHoliday = getWeekday(date) === 0 || holidayMap.has(date);

      for (const item of dayDemand) {
        const brand = brandMap.get(item.brand_id);
        const already = assignedByBp.get(item.brand_process_id) ?? new Set<string>();
        const asgs = assignmentsByBp.get(item.brand_process_id) ?? [];

        // Find primary owner names who are unavailable today for plain-English cover reasons
        const absentPrimaries = asgs
          .filter((a) => a.role === "primary")
          .filter((a) => {
            const rd = rdByEmpDate.get(`${a.employee_id}::${date}`);
            return !rd || rd.status !== "working";
          })
          .map((a) => empMap.get(a.employee_id)?.name ?? a.employee_id);

        while (already.size < item.min_staff) {
          const candidates = asgs
            .filter((a) => {
              if (already.has(a.employee_id)) return false;
              const emp = empMap.get(a.employee_id);
              if (!emp || !hasSkillAndShift(emp, item)) return false;
              const rd = rdByEmpDate.get(`${emp.id}::${date}`);
              if (!rd || rd.status !== "working") return false;
              const usedToday = hoursTodayByEmp.get(emp.id) ?? 0;
              if (usedToday + item.effort_hours_per_person > emp.daily_capacity_hours + 1e-9) {
                return false;
              }
              // For backup duties, do not steal capacity reserved for the backup's own primary duties today
              if (a.role === "backup") {
                const ownPrimaryLoad = estimatePrimaryLoadOnDate(emp.id, date);
                if (
                  Math.max(usedToday, ownPrimaryLoad) + item.effort_hours_per_person >
                  emp.daily_capacity_hours + 1e-9
                ) {
                  return false;
                }
              }
              return true;
            })
            .sort((a, b) => {
              // Primary before backup
              if (a.role !== b.role) return a.role === "primary" ? -1 : 1;
              // Priority asc
              if (a.priority !== b.priority) return a.priority - b.priority;
              const empA = empMap.get(a.employee_id)!;
              const empB = empMap.get(b.employee_id)!;
              // Same pod as brand first
              const samePodA = empA.pod_id === brand?.pod_id ? 0 : 1;
              const samePodB = empB.pod_id === brand?.pod_id ? 0 : 1;
              if (samePodA !== samePodB) return samePodA - samePodB;
              // Lowest total workload
              const loadA = totalHoursByEmp.get(empA.id) ?? 0;
              const loadB = totalHoursByEmp.get(empB.id) ?? 0;
              if (loadA !== loadB) return loadA - loadB;
              // Fewest Sunday/holiday duties
              const shA = sunHolCountByEmp.get(empA.id) ?? 0;
              const shB = sunHolCountByEmp.get(empB.id) ?? 0;
              if (shA !== shB) return shA - shB;
              // Deterministic tie-break by id
              return cmp(empA.id, empB.id);
            });

          const chosen = candidates[0];
          if (!chosen) break;

          const emp = empMap.get(chosen.employee_id)!;
          const rd = rdByEmpDate.get(`${emp.id}::${date}`)!;
          const isCover = chosen.role === "backup";
          const reason = isCover
            ? absentPrimaries.length > 0
              ? `Backup cover for ${absentPrimaries.join(", ")} on ${item.brand_name} ${item.process}.`
              : `Backup cover on ${item.brand_name} ${item.process} to meet minimum staffing (${item.min_staff}).`
            : `Primary owner for ${item.brand_name} ${item.process}.`;

          dayDuties.push({
            id: makeDutyId(rd.id, item.brand_process_id),
            roster_day_id: rd.id,
            brand_process_id: item.brand_process_id,
            is_cover: isCover,
            reason,
          });

          already.add(emp.id);
          assignedByBp.set(item.brand_process_id, already);
          hoursTodayByEmp.set(
            emp.id,
            (hoursTodayByEmp.get(emp.id) ?? 0) + item.effort_hours_per_person
          );
          totalHoursByEmp.set(
            emp.id,
            (totalHoursByEmp.get(emp.id) ?? 0) + item.effort_hours_per_person
          );
        }
      }

      // Track Sunday/holiday working counts (O(1) lookup via rdById)
      const workedToday = new Set<string>();
      for (const d of dayDuties) {
        const rd = rdById.get(d.roster_day_id);
        if (rd) workedToday.add(rd.employee_id);
      }
      if (isSundayOrHoliday) {
        for (const empId of workedToday) {
          sunHolCountByEmp.set(empId, (sunHolCountByEmp.get(empId) ?? 0) + 1);
        }
      }

      allDuties.push(...dayDuties);
    }

    return allDuties;
  }

  // Step 4: Assign duties
  let duties = assignAllDuties();

  // Step 5: Repair — try moving a weekly off within the same week to fix GAP/UNDERSTAFFED
  const rdValues = [...rdByEmpDate.values()];
  let currentViolations = validateRoster(input, rdValues, duties, demand);
  let hardCount = currentViolations.filter((v) => v.severity === "hard").length;

  const gapViolations = currentViolations.filter(
    (v) => (v.code === "GAP" || v.code === "UNDERSTAFFED") && v.date && v.brand_process_id
  );

  // Deduplicate by date+employee swap so we never re-test an already-rejected swap
  const triedSwaps = new Set<string>();
  const MAX_REPAIR_TRIALS = 40;
  let repairTrials = 0;

  // Map each demand date to its list of week dates
  const weekByDate = new Map<string, string[]>();
  for (const [, wd] of weeks.entries()) {
    for (const d of wd) weekByDate.set(d, wd);
  }

  for (const gap of gapViolations) {
    if (repairTrials >= MAX_REPAIR_TRIALS) break;
    const gapDate = gap.date!;
    const bpId = gap.brand_process_id!;
    const demandItem = (demandByDate.get(gapDate) ?? []).find(
      (d) => d.brand_process_id === bpId
    );
    if (!demandItem) continue;

    const targetWeek = weekByDate.get(gapDate);
    if (!targetWeek || targetWeek.length === 0) continue;

    const assignedEmps = (assignmentsByBp.get(bpId) ?? []).map((a) => a.employee_id);
    // Quick skip: if only one person is assigned with no backup, moving their off just moves the gap
    if (assignedEmps.length <= 1) continue;
    let repaired = false;

    for (const empId of assignedEmps) {
      if (repaired || repairTrials >= MAX_REPAIR_TRIALS) break;
      const emp = empMap.get(empId);
      if (!emp || !hasSkillAndShift(emp, demandItem)) continue;

      const offKey = `${empId}::${gapDate}`;
      const offRd = rdByEmpDate.get(offKey);
      if (!offRd || offRd.locked || offRd.status !== "weekly_off") continue;
      if (fixedUnavailable.has(offKey)) continue;

      for (const swapDate of targetWeek) {
        if (repairTrials >= MAX_REPAIR_TRIALS) break;
        if (swapDate === gapDate) continue;
        const swapSig = `${empId}::${gapDate}::${swapDate}`;
        if (triedSwaps.has(swapSig)) continue;
        triedSwaps.add(swapSig);

        const swapKey = `${empId}::${swapDate}`;
        const swapRd = rdByEmpDate.get(swapKey);
        if (!swapRd || swapRd.locked || swapRd.status !== "working") continue;

        repairTrials++;

        // Snapshot before swap
        const prevOffStatus: RosterDayStatus = offRd.status;
        const prevOffReason: string = offRd.reason;
        const prevSwapStatus: RosterDayStatus = swapRd.status;
        const prevSwapReason: string = swapRd.reason;

        offRd.status = "working";
        offRd.reason = `Moved weekly off to ${formatShortDate(swapDate)} to cover ${demandItem.brand_name} ${demandItem.process}.`;
        swapRd.status = "weekly_off";
        swapRd.reason = `Weekly off moved from ${formatShortDate(gapDate)} to maintain coverage.`;

        const candidateDuties = assignAllDuties();
        const candidateViolations = validateRoster(
          input,
          rdValues,
          candidateDuties,
          demand
        );
        const candidateHardCount = candidateViolations.filter(
          (v) => v.severity === "hard"
        ).length;
        const beforeNoRest = currentViolations.filter((v) => v.code === "NO_REST").length;
        const afterNoRest = candidateViolations.filter((v) => v.code === "NO_REST").length;

        if (candidateHardCount < hardCount && afterNoRest <= beforeNoRest) {
          duties = candidateDuties;
          currentViolations = candidateViolations;
          hardCount = candidateHardCount;
          repaired = true;
          break;
        } else {
          // Revert swap
          offRd.status = prevOffStatus;
          offRd.reason = prevOffReason;
          swapRd.status = prevSwapStatus;
          swapRd.reason = prevSwapReason;
        }
      }
    }
  }

  // Mark idle employees on public holidays with status "holiday" for clarity
  const dutyRdIds = new Set(duties.map((d) => d.roster_day_id));
  for (const rd of rdByEmpDate.values()) {
    if (rd.locked) continue;
    const holidayName = holidayMap.get(rd.date);
    if (holidayName && rd.status === "working" && !dutyRdIds.has(rd.id)) {
      rd.status = "holiday";
      rd.reason = `Public holiday (${holidayName}).`;
    }
  }

  // Step 6: Validate final roster
  const finalRosterDays = [...rdByEmpDate.values()].sort((a, b) =>
    a.date === b.date ? cmp(a.employee_id, b.employee_id) : cmp(a.date, b.date)
  );
  const finalDuties = [...duties].sort((a, b) => cmp(a.id, b.id));
  const violations = validateRoster(input, finalRosterDays, finalDuties, demand);
  const hardViolations = violations.filter((v) => v.severity === "hard");
  const softViolations = violations.filter((v) => v.severity === "soft");
  const compOffsEarned = computeCompOffsEarned(input, finalRosterDays, finalDuties);

  const roster: Roster = {
    id: rosterId,
    month: input.month,
    status: "draft",
    version: input.version ?? 1,
  };

  return {
    roster,
    roster_days: finalRosterDays,
    duties: finalDuties,
    demand,
    violations,
    hard_violations: hardViolations,
    soft_violations: softViolations,
    comp_offs_earned: compOffsEarned,
    valid: hardViolations.length === 0,
  };
}
