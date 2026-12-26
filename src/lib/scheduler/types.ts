import type {
  Assignment,
  Brand,
  BrandProcess,
  CoverageOverride,
  Duty,
  Employee,
  Holiday,
  Leave,
  Pod,
  Roster,
  RosterDay,
  Unavailability,
} from "@/lib/data/types";

export type HardViolationCode =
  | "GAP"
  | "UNDERSTAFFED"
  | "ON_LEAVE"
  | "OVER_CAPACITY"
  | "SHIFT_MISMATCH"
  | "NO_SKILL"
  | "NO_REST"
  | "OFFS_SHORT";

export type SoftViolationCode =
  | "PREFERRED_OFF_MISSED"
  | "UNEVEN_SUNDAY_HOLIDAY_WORK"
  | "BACKUP_CHANGED_OFTEN";

export interface Violation {
  id: string;
  severity: "hard" | "soft";
  code: HardViolationCode | SoftViolationCode;
  date?: string;
  brand_id?: string;
  brand_process_id?: string;
  employee_id?: string;
  message: string;
}

export interface DemandItem {
  date: string;
  brand_id: string;
  brand_name: string;
  brand_process_id: string;
  process: string;
  window_start: string;
  window_end: string;
  min_staff: number;
  effort_hours_per_person: number;
  is_holiday: boolean;
  is_sunday: boolean;
}

export interface CompOffEarned {
  employee_id: string;
  date: string;
  reason: string;
}

export interface ScheduleInput {
  month: string; // YYYY-MM
  pods: Pod[];
  employees: Employee[];
  brands: Brand[];
  brand_processes: BrandProcess[];
  coverage_overrides: CoverageOverride[];
  assignments: Assignment[];
  holidays: Holiday[];
  unavailability: Unavailability[];
  leaves: Leave[];
  /** Optional prior roster days for cross-month week checks & rest streaks */
  previous_roster_days?: RosterDay[];
  /** Optional locked cells to preserve during regeneration */
  locked_roster_days?: RosterDay[];
  /** Duties belonging to locked_roster_days */
  locked_duties?: Duty[];
  /**
   * Keys formatted as `${employee_id}::${date}` representing manager-approved
   * work on a weekly off or holiday (earns 1 comp-off, does not count as OFFS_SHORT).
   */
  approved_extra_work_keys?: string[];
  /** Roster id / version metadata */
  roster_id?: string;
  version?: number;
}

export interface ScheduleResult {
  roster: Roster;
  roster_days: RosterDay[];
  duties: Duty[];
  demand: DemandItem[];
  violations: Violation[];
  hard_violations: Violation[];
  soft_violations: Violation[];
  comp_offs_earned: CompOffEarned[];
  valid: boolean;
}
