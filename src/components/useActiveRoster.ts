"use client";

import { useMemo } from "react";
import { useCoverLine } from "./CoverLineProvider";
import {
  computeCompOffsEarned,
  computeRiskRadar,
  getDaysInMonth,
  validateRoster,
  type CompOffEarned,
  type RiskRadarItem,
  type Violation,
} from "@/lib/scheduler";
import type { Duty, Roster, RosterDay } from "@/lib/data/types";

export interface ActiveRosterState {
  month: string;
  days: string[];
  roster: Roster | null;
  rosterDays: RosterDay[];
  duties: Duty[];
  violations: Violation[];
  hardViolations: Violation[];
  softViolations: Violation[];
  compOffsEarned: CompOffEarned[];
  riskRadar: RiskRadarItem[];
}

export function useActiveRoster(): ActiveRosterState {
  const { data, month, activePodId } = useCoverLine();

  return useMemo(() => {
    const days = getDaysInMonth(month);
    if (!data) {
      return {
        month,
        days,
        roster: null,
        rosterDays: [],
        duties: [],
        violations: [],
        hardViolations: [],
        softViolations: [],
        compOffsEarned: [],
        riskRadar: [],
      };
    }

    const roster = data.rosters.find((r) => r.month === month) ?? null;
    const riskRadar = computeRiskRadar(data, month, activePodId);

    if (!roster) {
      return {
        month,
        days,
        roster: null,
        rosterDays: [],
        duties: [],
        violations: [],
        hardViolations: [],
        softViolations: [],
        compOffsEarned: [],
        riskRadar,
      };
    }

    const rosterDays = data.roster_days.filter((rd) => rd.roster_id === roster.id);
    const rdIds = new Set(rosterDays.map((rd) => rd.id));
    const duties = data.duties.filter((d) => rdIds.has(d.roster_day_id));

    // Include previous month roster days for accurate cross-month NO_REST / OFFS_SHORT checks
    const [y, m] = month.split("-").map(Number);
    const prevDt = new Date(Date.UTC(y, m - 2, 1));
    const prevMonth = `${prevDt.getUTCFullYear()}-${String(prevDt.getUTCMonth() + 1).padStart(2, "0")}`;
    const prevRoster = data.rosters.find((r) => r.month === prevMonth);
    const prevDays = prevRoster
      ? data.roster_days.filter((rd) => rd.roster_id === prevRoster.id)
      : [];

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

    const violations = validateRoster(scheduleInput, rosterDays, duties);
    const hardViolations = violations.filter((v) => v.severity === "hard");
    const softViolations = violations.filter((v) => v.severity === "soft");
    const compOffsEarned = computeCompOffsEarned(scheduleInput, rosterDays, duties);

    return {
      month,
      days,
      roster,
      rosterDays,
      duties,
      violations,
      hardViolations,
      softViolations,
      compOffsEarned,
      riskRadar,
    };
  }, [data, month, activePodId]);
}
