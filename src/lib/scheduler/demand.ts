import { getDaysInMonth, getWeekday } from "./dates";
import type { DemandItem, ScheduleInput } from "./types";

/**
 * Step 1: Build demand list for every required brand process on every day of the month.
 * Respects coverage_overrides first, then working_weekdays, then works_public_holidays.
 * Output is deterministically sorted by date, then brand_process_id.
 */
export function buildMonthlyDemand(input: ScheduleInput): DemandItem[] {
  const days = getDaysInMonth(input.month);
  const brandMap = new Map(input.brands.map((b) => [b.id, b]));
  const holidaySet = new Set(input.holidays.map((h) => h.date));
  const overrideMap = new Map<string, number>();

  for (const ovr of input.coverage_overrides) {
    overrideMap.set(`${ovr.brand_process_id}::${ovr.date}`, ovr.min_staff);
  }

  const sortedProcesses = [...input.brand_processes].sort((a, b) =>
    a.id.localeCompare(b.id)
  );

  const demand: DemandItem[] = [];

  for (const date of days) {
    const weekday = getWeekday(date);
    const isHoliday = holidaySet.has(date);
    const isSunday = weekday === 0;

    for (const bp of sortedProcesses) {
      const overrideKey = `${bp.id}::${date}`;
      const hasOverride = overrideMap.has(overrideKey);
      const effectiveMinStaff = hasOverride
        ? overrideMap.get(overrideKey)!
        : bp.min_staff;

      if (effectiveMinStaff <= 0) continue;

      if (!hasOverride) {
        if (!bp.working_weekdays.includes(weekday)) continue;
        if (isHoliday && !bp.works_public_holidays) continue;
      }

      const brand = brandMap.get(bp.brand_id);
      demand.push({
        date,
        brand_id: bp.brand_id,
        brand_name: brand?.name ?? bp.brand_id,
        brand_process_id: bp.id,
        process: bp.process,
        window_start: bp.window_start,
        window_end: bp.window_end,
        min_staff: effectiveMinStaff,
        effort_hours_per_person: bp.effort_hours_per_person,
        is_holiday: isHoliday,
        is_sunday: isSunday,
      });
    }
  }

  return demand;
}
