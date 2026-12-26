export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun ... 6 = Sat

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  0: "Sun",
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
};

export const DEFAULT_SKILLS = [
  "CS",
  "ACC",
  "Retention",
  "NDR",
  "Tamil CS",
] as const;

export type AssignmentRole = "primary" | "backup";
export type LeaveType = "planned" | "sick" | "comp_off";
export type LeaveStatus = "pending" | "approved" | "rejected";
export type RosterStatus = "draft" | "published" | "published_with_gaps";
export type RosterDayStatus =
  | "working"
  | "weekly_off"
  | "holiday"
  | "leave"
  | "comp_off";

export type CalendarPresetKey =
  | "all_365"
  | "daily_except_holidays"
  | "no_sundays_or_holidays"
  | "custom";

export interface CalendarPreset {
  key: Exclude<CalendarPresetKey, "custom">;
  label: string;
  working_weekdays: Weekday[];
  works_public_holidays: boolean;
}

export const CALENDAR_PRESETS: CalendarPreset[] = [
  {
    key: "all_365",
    label: "All 365 days",
    working_weekdays: [0, 1, 2, 3, 4, 5, 6],
    works_public_holidays: true,
  },
  {
    key: "daily_except_holidays",
    label: "Daily except public holidays",
    working_weekdays: [0, 1, 2, 3, 4, 5, 6],
    works_public_holidays: false,
  },
  {
    key: "no_sundays_or_holidays",
    label: "No Sundays or public holidays",
    working_weekdays: [1, 2, 3, 4, 5, 6],
    works_public_holidays: false,
  },
];

export function detectCalendarPreset(
  workingWeekdays: number[],
  worksPublicHolidays: boolean
): CalendarPresetKey {
  const sorted = [...new Set(workingWeekdays)].sort((a, b) => a - b);
  for (const preset of CALENDAR_PRESETS) {
    const pSorted = [...preset.working_weekdays].sort((a, b) => a - b);
    if (
      preset.works_public_holidays === worksPublicHolidays &&
      sorted.length === pSorted.length &&
      sorted.every((d, i) => d === pSorted[i])
    ) {
      return preset.key;
    }
  }
  return "custom";
}

export interface Pod {
  id: string;
  name: string;
  lead_id: string | null;
}

export interface Employee {
  id: string;
  name: string;
  pod_id: string;
  skills: string[];
  shift_start: string; // HH:MM
  shift_end: string; // HH:MM
  daily_capacity_hours: number;
  offs_per_week: number;
  preferred_off_days: Weekday[];
  active: boolean;
}

export interface Brand {
  id: string;
  name: string;
  pod_id: string;
  handover_notes: string;
  client_contact: string;
}

export interface BrandProcess {
  id: string;
  brand_id: string;
  process: string;
  working_weekdays: Weekday[];
  works_public_holidays: boolean;
  window_start: string; // HH:MM
  window_end: string; // HH:MM
  min_staff: number;
  effort_hours_per_person: number;
}

export interface CoverageOverride {
  id: string;
  brand_process_id: string;
  date: string; // YYYY-MM-DD
  min_staff: number;
}

export interface Assignment {
  id: string;
  employee_id: string;
  brand_process_id: string;
  role: AssignmentRole;
  priority: number;
}

export interface Holiday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
}

export interface Unavailability {
  id: string;
  employee_id: string;
  weekday: Weekday | null;
  date: string | null; // YYYY-MM-DD
  note: string;
}

export interface Leave {
  id: string;
  employee_id: string;
  date: string; // YYYY-MM-DD
  type: LeaveType;
  status: LeaveStatus;
}

export interface Roster {
  id: string;
  month: string; // YYYY-MM
  status: RosterStatus;
  version: number;
}

export interface RosterDay {
  id: string;
  roster_id: string;
  employee_id: string;
  date: string; // YYYY-MM-DD
  status: RosterDayStatus;
  locked: boolean;
  reason: string;
}

export interface Duty {
  id: string;
  roster_day_id: string;
  brand_process_id: string;
  is_cover: boolean;
  reason: string;
}

export interface ChangeLogEntry {
  id: string;
  roster_id: string | null;
  actor: string;
  what: string;
  why: string;
  created_at: string;
}

export interface CoverLineData {
  pods: Pod[];
  employees: Employee[];
  brands: Brand[];
  brand_processes: BrandProcess[];
  coverage_overrides: CoverageOverride[];
  assignments: Assignment[];
  holidays: Holiday[];
  unavailability: Unavailability[];
  leaves: Leave[];
  rosters: Roster[];
  roster_days: RosterDay[];
  duties: Duty[];
  change_log: ChangeLogEntry[];
}

export type EntityName =
  | "pods"
  | "employees"
  | "brands"
  | "brand_processes"
  | "coverage_overrides"
  | "assignments"
  | "holidays"
  | "unavailability"
  | "leaves";
