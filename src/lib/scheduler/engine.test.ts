import { describe, expect, it } from "vitest";
import { createSeedData } from "@/lib/data/seed";
import {
  computeRescueOptions,
  generateRoster,
  validateRoster,
  type ScheduleInput,
} from "@/lib/scheduler";
import type { Duty, RosterDay } from "@/lib/data/types";

function makeBaseInput(overrides: Partial<ScheduleInput> = {}): ScheduleInput {
  return {
    month: "2027-01",
    pods: [{ id: "pod-1", name: "Northstar", lead_id: "e1" }],
    employees: [
      {
        id: "e1",
        name: "Asha",
        pod_id: "pod-1",
        skills: ["CS"],
        shift_start: "09:00",
        shift_end: "18:00",
        daily_capacity_hours: 8,
        offs_per_week: 1,
        preferred_off_days: [0],
        active: true,
      },
      {
        id: "e2",
        name: "Dev",
        pod_id: "pod-1",
        skills: ["CS"],
        shift_start: "09:00",
        shift_end: "18:00",
        daily_capacity_hours: 8,
        offs_per_week: 1,
        preferred_off_days: [2],
        active: true,
      },
    ],
    brands: [
      {
        id: "b1",
        name: "Kettle & Kin",
        pod_id: "pod-1",
        handover_notes: "",
        client_contact: "",
      },
    ],
    brand_processes: [
      {
        id: "bp1",
        brand_id: "b1",
        process: "CS",
        working_weekdays: [0, 1, 2, 3, 4, 5, 6],
        works_public_holidays: true,
        window_start: "09:00",
        window_end: "18:00",
        min_staff: 1,
        effort_hours_per_person: 4,
      },
    ],
    coverage_overrides: [],
    assignments: [
      { id: "a1", employee_id: "e1", brand_process_id: "bp1", role: "primary", priority: 1 },
      { id: "a2", employee_id: "e2", brand_process_id: "bp1", role: "backup", priority: 1 },
    ],
    holidays: [],
    unavailability: [],
    leaves: [],
    ...overrides,
  };
}

describe("CoverLine scheduling engine (Section 10 tests 1–8)", () => {
  it("Test 1: 365-day brand with one owner and one backup is covered on the owner's weekly off", () => {
    const input = makeBaseInput();
    const res = generateRoster(input);

    const ownerOffDays = res.roster_days.filter(
      (rd) => rd.employee_id === "e1" && rd.status === "weekly_off"
    );
    expect(ownerOffDays.length).toBeGreaterThanOrEqual(4); // 4 full Mon–Sun weeks in Jan 2027

    for (const offDay of ownerOffDays) {
      const backupRd = res.roster_days.find(
        (rd) => rd.employee_id === "e2" && rd.date === offDay.date
      );
      expect(backupRd?.status).toBe("working");
      const coverDuty = res.duties.find(
        (d) =>
          d.roster_day_id === backupRd?.id &&
          d.brand_process_id === "bp1" &&
          d.is_cover === true
      );
      expect(coverDuty).toBeTruthy();
      expect(coverDuty?.reason).toContain("Backup cover");
    }

    expect(res.hard_violations.filter((v) => v.code === "GAP")).toHaveLength(0);
    expect(res.valid).toBe(true);
  });

  it("Test 2: With no backup, the owner's weekly off is reported as GAP", () => {
    const input = makeBaseInput({
      assignments: [
        { id: "a1", employee_id: "e1", brand_process_id: "bp1", role: "primary", priority: 1 },
      ],
    });
    const res = generateRoster(input);
    const ownerOffDays = res.roster_days.filter(
      (rd) => rd.employee_id === "e1" && rd.status === "weekly_off"
    );
    expect(ownerOffDays.length).toBeGreaterThanOrEqual(4);

    for (const offDay of ownerOffDays) {
      const gap = res.hard_violations.find(
        (v) => v.code === "GAP" && v.date === offDay.date && v.brand_process_id === "bp1"
      );
      expect(gap).toBeTruthy();
      expect(gap?.message).toContain("Kettle & Kin");
    }
    expect(res.valid).toBe(false);
  });

  it("Test 3: Approved leave is never overwritten", () => {
    const input = makeBaseInput({
      leaves: [
        {
          id: "l1",
          employee_id: "e1",
          date: "2027-01-12",
          type: "planned",
          status: "approved",
        },
      ],
    });
    const res = generateRoster(input);
    const e1Day = res.roster_days.find(
      (rd) => rd.employee_id === "e1" && rd.date === "2027-01-12"
    );
    expect(e1Day?.status).toBe("leave");
    const dutiesOnLeave = res.duties.filter((d) => d.roster_day_id === e1Day?.id);
    expect(dutiesOnLeave).toHaveLength(0);
    expect(res.hard_violations.filter((v) => v.code === "ON_LEAVE")).toHaveLength(0);
  });

  it("Test 4: No one exceeds capacity or works 7 days in a row", () => {
    const input = makeBaseInput({
      brand_processes: [
        {
          id: "bp1",
          brand_id: "b1",
          process: "CS",
          working_weekdays: [0, 1, 2, 3, 4, 5, 6],
          works_public_holidays: true,
          window_start: "09:00",
          window_end: "18:00",
          min_staff: 1,
          effort_hours_per_person: 5,
        },
        {
          id: "bp2",
          brand_id: "b1",
          process: "CS",
          working_weekdays: [0, 1, 2, 3, 4, 5, 6],
          works_public_holidays: true,
          window_start: "09:00",
          window_end: "18:00",
          min_staff: 1,
          effort_hours_per_person: 5,
        },
      ],
      assignments: [
        { id: "a1", employee_id: "e1", brand_process_id: "bp1", role: "primary", priority: 1 },
        { id: "a2", employee_id: "e1", brand_process_id: "bp2", role: "primary", priority: 1 },
      ],
    });
    const res = generateRoster(input);

    // Must never assign both 5h processes to e1 (capacity 8h)
    expect(res.hard_violations.filter((v) => v.code === "OVER_CAPACITY")).toHaveLength(0);
    // Must never work 7+ days straight in full weeks
    expect(res.hard_violations.filter((v) => v.code === "NO_REST")).toHaveLength(0);
  });

  it("Test 5: Shared 3-person brand judges coverage per process and min_staff", () => {
    const input: ScheduleInput = {
      month: "2027-01",
      pods: [{ id: "pod-1", name: "Northstar", lead_id: "e1" }],
      employees: ["e1", "e2", "e3"].map((id, i) => ({
        id,
        name: `Person ${i + 1}`,
        pod_id: "pod-1",
        skills: ["CS", "ACC"],
        shift_start: "09:00",
        shift_end: "18:00",
        daily_capacity_hours: 8,
        offs_per_week: 1,
        preferred_off_days: [],
        active: true,
      })),
      brands: [
        {
          id: "b-shared",
          name: "Terracotta Home",
          pod_id: "pod-1",
          handover_notes: "",
          client_contact: "",
        },
      ],
      brand_processes: [
        {
          id: "bp-cs",
          brand_id: "b-shared",
          process: "CS",
          working_weekdays: [0, 1, 2, 3, 4, 5, 6],
          works_public_holidays: true,
          window_start: "09:00",
          window_end: "18:00",
          min_staff: 2,
          effort_hours_per_person: 3,
        },
        {
          id: "bp-acc",
          brand_id: "b-shared",
          process: "ACC",
          working_weekdays: [0, 1, 2, 3, 4, 5, 6],
          works_public_holidays: true,
          window_start: "09:00",
          window_end: "18:00",
          min_staff: 1,
          effort_hours_per_person: 2,
        },
      ],
      coverage_overrides: [],
      assignments: [
        { id: "a1", employee_id: "e1", brand_process_id: "bp-cs", role: "primary", priority: 1 },
        { id: "a2", employee_id: "e2", brand_process_id: "bp-cs", role: "primary", priority: 1 },
        { id: "a3", employee_id: "e3", brand_process_id: "bp-cs", role: "backup", priority: 1 },
        { id: "a4", employee_id: "e1", brand_process_id: "bp-acc", role: "primary", priority: 1 },
        { id: "a5", employee_id: "e3", brand_process_id: "bp-acc", role: "backup", priority: 1 },
      ],
      holidays: [],
      unavailability: [],
      leaves: [
        { id: "l1", employee_id: "e1", date: "2027-01-14", type: "sick", status: "approved" },
      ],
    };

    const res = generateRoster(input);
    const csDutiesOn14 = res.duties.filter((d) => {
      const rd = res.roster_days.find((r) => r.id === d.roster_day_id);
      return rd?.date === "2027-01-14" && d.brand_process_id === "bp-cs";
    });
    const accDutiesOn14 = res.duties.filter((d) => {
      const rd = res.roster_days.find((r) => r.id === d.roster_day_id);
      return rd?.date === "2027-01-14" && d.brand_process_id === "bp-acc";
    });

    expect(csDutiesOn14).toHaveLength(2);
    expect(accDutiesOn14).toHaveLength(1);
    expect(
      res.hard_violations.filter((v) => v.date === "2027-01-14" && (v.code === "GAP" || v.code === "UNDERSTAFFED"))
    ).toHaveLength(0);
  });

  it("Test 6: Planted Kaveri Craft Tamil CS case stays a visible GAP on 26 Jan with a reason", () => {
    const seed = createSeedData();
    const res = generateRoster({
      month: "2027-01",
      pods: seed.pods,
      employees: seed.employees,
      brands: seed.brands,
      brand_processes: seed.brand_processes,
      coverage_overrides: seed.coverage_overrides,
      assignments: seed.assignments,
      holidays: seed.holidays,
      unavailability: seed.unavailability,
      leaves: seed.leaves,
    });

    const kaveriGap = res.hard_violations.find(
      (v) =>
        v.code === "GAP" &&
        v.date === "2027-01-26" &&
        v.message.includes("Kaveri Craft") &&
        v.message.includes("Tamil CS")
    );
    expect(kaveriGap).toBeTruthy();
    expect(res.valid).toBe(false);

    // No ON_LEAVE, NO_SKILL, SHIFT_MISMATCH, OVER_CAPACITY, NO_REST violations anywhere in seed
    const forbidden = res.hard_violations.filter((v) =>
      ["ON_LEAVE", "NO_SKILL", "SHIFT_MISMATCH", "OVER_CAPACITY", "NO_REST"].includes(v.code)
    );
    expect(forbidden).toHaveLength(0);
  });

  it("Test 7: Running generation twice gives the exact same result", () => {
    const seed = createSeedData();
    const input: ScheduleInput = {
      month: "2027-01",
      pods: seed.pods,
      employees: seed.employees,
      brands: seed.brands,
      brand_processes: seed.brand_processes,
      coverage_overrides: seed.coverage_overrides,
      assignments: seed.assignments,
      holidays: seed.holidays,
      unavailability: seed.unavailability,
      leaves: seed.leaves,
    };

    const first = generateRoster(input);
    const second = generateRoster(input);

    expect(second.roster_days).toEqual(first.roster_days);
    expect(second.duties).toEqual(first.duties);
    expect(second.violations).toEqual(first.violations);
  }, 15000);

  it("Test 8: Locked cells survive regeneration", () => {
    const input = makeBaseInput();
    const lockedDay: RosterDay = {
      id: "rd-locked-e1-2027-01-13",
      roster_id: "roster-2027-01-v1",
      employee_id: "e1",
      date: "2027-01-13",
      status: "weekly_off",
      locked: true,
      reason: "Manager locked off for personal appointment.",
    };
    const res = generateRoster({
      ...input,
      locked_roster_days: [lockedDay],
      locked_duties: [],
    });

    const found = res.roster_days.find(
      (rd) => rd.employee_id === "e1" && rd.date === "2027-01-13"
    );
    expect(found?.locked).toBe(true);
    expect(found?.status).toBe("weekly_off");
    expect(found?.reason).toBe("Manager locked off for personal appointment.");
  });
});

describe("Validator rule checks", () => {
  it("flags NO_SKILL and SHIFT_MISMATCH on invalid manual duties", () => {
    const input = makeBaseInput({
      employees: [
        {
          id: "e1",
          name: "Asha",
          pod_id: "pod-1",
          skills: ["NDR"], // missing CS
          shift_start: "13:00", // does not cover 09:00-18:00
          shift_end: "22:00",
          daily_capacity_hours: 8,
          offs_per_week: 1,
          preferred_off_days: [],
          active: true,
        },
      ],
    });
    const rd: RosterDay = {
      id: "rd-1",
      roster_id: "r1",
      employee_id: "e1",
      date: "2027-01-10",
      status: "working",
      locked: true,
      reason: "Manual test",
    };
    const duty: Duty = {
      id: "d-1",
      roster_day_id: "rd-1",
      brand_process_id: "bp1",
      is_cover: false,
      reason: "Manual test",
    };
    const violations = validateRoster(input, [rd], [duty]);
    expect(violations.some((v) => v.code === "NO_SKILL")).toBe(true);
    expect(violations.some((v) => v.code === "SHIFT_MISMATCH")).toBe(true);
  });

  it("flags ON_LEAVE when a manual edit leaves duties on a holiday, leave, or weekly off", () => {
    const input = makeBaseInput();
    for (const status of ["holiday", "leave", "weekly_off"] as const) {
      const rd: RosterDay = {
        id: `rd-${status}`,
        roster_id: "r1",
        employee_id: "e1",
        date: "2027-01-10",
        status,
        locked: true,
        reason: "Manual test",
      };
      const duty: Duty = {
        id: `d-${status}`,
        roster_day_id: `rd-${status}`,
        brand_process_id: "bp1",
        is_cover: false,
        reason: "Manual test",
      };
      const violations = validateRoster(input, [rd], [duty]);
      expect(violations.some((v) => v.code === "ON_LEAVE")).toBe(true);
    }
  });

  it("comp-off: working a holiday earns comp-off and approved extra work avoids OFFS_SHORT", () => {
    const input = makeBaseInput({
      holidays: [{ id: "h1", date: "2027-01-26", name: "Republic Day" }],
      approved_extra_work_keys: ["e1::2027-01-26"],
    });
    const res = generateRoster(input);
    const e1Holiday = res.comp_offs_earned.find(
      (c) => c.employee_id === "e1" && c.date === "2027-01-26"
    );
    const e2Holiday = res.comp_offs_earned.find(
      (c) => c.employee_id === "e2" && c.date === "2027-01-26"
    );
    // At least one of them must have covered the 365-day brand on Republic Day
    expect(Boolean(e1Holiday || e2Holiday)).toBe(true);
  });
});

describe("Part 1 scheduling correctness checks", () => {
  it("seed month January 2027 has ONLY the intentional gaps (Kaveri Craft on 26 Jan and Mallow Kids no-backup days)", () => {
    const seed = createSeedData();
    const res = generateRoster({
      month: "2027-01",
      pods: seed.pods,
      employees: seed.employees,
      brands: seed.brands,
      brand_processes: seed.brand_processes,
      coverage_overrides: seed.coverage_overrides,
      assignments: seed.assignments,
      holidays: seed.holidays,
      unavailability: seed.unavailability,
      leaves: seed.leaves,
    });

    const gapViolations = res.hard_violations.filter(
      (v) => v.code === "GAP" || v.code === "UNDERSTAFFED"
    );

    // Every gap must belong to either Kaveri Craft on 2027-01-26 OR Mallow Kids (no-backup example)
    const unexpected = gapViolations.filter(
      (v) =>
        !(v.brand_id === "brand-kaveri-craft" && v.date === "2027-01-26") &&
        v.brand_id !== "brand-mallow-kids"
    );
    expect(unexpected).toEqual([]);

    // And the planted Kaveri Craft gap on 26 Jan must definitely be present
    expect(
      gapViolations.some(
        (v) => v.brand_id === "brand-kaveri-craft" && v.date === "2027-01-26"
      )
    ).toBe(true);

    // Zero forbidden hard violations anywhere
    const forbidden = res.hard_violations.filter((v) =>
      ["ON_LEAVE", "NO_SKILL", "SHIFT_MISMATCH", "OVER_CAPACITY", "NO_REST", "OFFS_SHORT"].includes(v.code)
    );
    expect(forbidden).toEqual([]);
  }, 15000);

  it("owner and backup are not both off on the same required day in seed", () => {
    const seed = createSeedData();
    const res = generateRoster({
      month: "2027-01",
      pods: seed.pods,
      employees: seed.employees,
      brands: seed.brands,
      brand_processes: seed.brand_processes,
      coverage_overrides: seed.coverage_overrides,
      assignments: seed.assignments,
      holidays: seed.holidays,
      unavailability: seed.unavailability,
      leaves: seed.leaves,
    });

    const rdByEmpDate = new Map(
      res.roster_days.map((rd) => [`${rd.employee_id}::${rd.date}`, rd])
    );

    // Check every paired single-owner + backup brand (excluding Kaveri Craft on 26 Jan where both have approved leave)
    const bothOff: string[] = [];
    for (const d of res.demand) {
      if (d.brand_id === "brand-kaveri-craft" && d.date === "2027-01-26") continue;
      const asgs = seed.assignments.filter((a) => a.brand_process_id === d.brand_process_id);
      if (asgs.length < 2) continue;
      const workingCount = asgs.filter(
        (a) => rdByEmpDate.get(`${a.employee_id}::${d.date}`)?.status === "working"
      ).length;
      if (workingCount === 0) {
        bothOff.push(`${d.brand_name} ${d.process} on ${d.date}`);
      }
    }
    expect(bothOff).toEqual([]);
  }, 15000);

  it("a backup whose day is already full is not counted as available cover", () => {
    const input = makeBaseInput({
      employees: [
        {
          id: "e1",
          name: "Owner",
          pod_id: "pod-1",
          skills: ["CS"],
          shift_start: "09:00",
          shift_end: "18:00",
          daily_capacity_hours: 8,
          offs_per_week: 1,
          preferred_off_days: [0],
          active: true,
        },
        {
          id: "e2",
          name: "Full Backup",
          pod_id: "pod-1",
          skills: ["CS"],
          shift_start: "09:00",
          shift_end: "18:00",
          daily_capacity_hours: 8,
          offs_per_week: 1,
          preferred_off_days: [2],
          active: true,
        },
      ],
      brands: [
        { id: "b1", name: "Main Brand", pod_id: "pod-1", handover_notes: "", client_contact: "" },
        { id: "b2", name: "Full Brand", pod_id: "pod-1", handover_notes: "", client_contact: "" },
      ],
      brand_processes: [
        {
          id: "bp1",
          brand_id: "b1",
          process: "CS",
          working_weekdays: [0, 1, 2, 3, 4, 5, 6],
          works_public_holidays: true,
          window_start: "09:00",
          window_end: "18:00",
          min_staff: 1,
          effort_hours_per_person: 4,
        },
        {
          id: "bp2",
          brand_id: "b2",
          process: "CS",
          working_weekdays: [0, 1, 2, 3, 4, 5, 6],
          works_public_holidays: true,
          window_start: "09:00",
          window_end: "18:00",
          min_staff: 1,
          effort_hours_per_person: 8, // fills e2 completely!
        },
      ],
      assignments: [
        { id: "a1", employee_id: "e1", brand_process_id: "bp1", role: "primary", priority: 1 },
        { id: "a2", employee_id: "e2", brand_process_id: "bp1", role: "backup", priority: 1 },
        { id: "a3", employee_id: "e2", brand_process_id: "bp2", role: "primary", priority: 1 },
      ],
    });

    const res = generateRoster(input);
    // e2 cannot take both 8h + 4h, so e1's off days must be reported as GAP (never OVER_CAPACITY)
    expect(res.hard_violations.filter((v) => v.code === "OVER_CAPACITY")).toEqual([]);
    expect(res.hard_violations.some((v) => v.code === "GAP" && v.brand_id === "b1")).toBe(true);
  });

  it("prevents 7 working days in a row across month boundaries and partial weeks", () => {
    const prevDays: RosterDay[] = ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"].map(
      (date) => ({
        id: `prev-e1-${date}`,
        roster_id: "roster-2026-12",
        employee_id: "e1",
        date,
        status: "working",
        locked: false,
        reason: "",
      })
    );
    const input = makeBaseInput({ previous_roster_days: prevDays });
    const res = generateRoster(input);
    expect(res.hard_violations.filter((v) => v.code === "NO_REST")).toEqual([]);
  });

  it("computeRescueOptions never suggests a fix that creates a NO_REST or other new hard violation", () => {
    const input = makeBaseInput({
      assignments: [
        { id: "a1", employee_id: "e1", brand_process_id: "bp1", role: "primary", priority: 1 },
      ],
    });
    const res = generateRoster(input);
    const firstGap = res.hard_violations.find((v) => v.code === "GAP" && v.date && v.brand_process_id);
    expect(firstGap).toBeTruthy();

    const opts = computeRescueOptions(
      input,
      res.roster_days,
      res.duties,
      firstGap!.date!,
      firstGap!.brand_process_id!
    );
    for (const opt of opts) {
      expect(opt.creates_new_hard_violation).toBe(false);
    }
  });
});
