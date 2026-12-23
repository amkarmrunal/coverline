import { describe, expect, it } from "vitest";
import { createSeedData } from "./seed";

describe("Phase 1 seed data invariants (Section 9)", () => {
  it("has 4 pods with leads, 32 employees, and 25 brands", () => {
    const data = createSeedData();
    expect(data.pods).toHaveLength(4);
    expect(data.employees).toHaveLength(32);
    expect(data.brands).toHaveLength(25);

    const empIds = new Set(data.employees.map((e) => e.id));
    for (const pod of data.pods) {
      expect(pod.lead_id).toBeTruthy();
      expect(empIds.has(pod.lead_id!)).toBe(true);
    }
  });

  it("has 20 single-owner brands and 5 shared brands covering all 32 employees", () => {
    const data = createSeedData();
    let single = 0;
    let shared = 0;
    const assignedPrimaryEmployees = new Set<string>();

    for (const brand of data.brands) {
      const bpIds = new Set(
        data.brand_processes
          .filter((bp) => bp.brand_id === brand.id)
          .map((bp) => bp.id)
      );
      const owners = new Set(
        data.assignments
          .filter((a) => a.role === "primary" && bpIds.has(a.brand_process_id))
          .map((a) => a.employee_id)
      );
      owners.forEach((id) => assignedPrimaryEmployees.add(id));
      if (owners.size === 1) single++;
      else if (owners.size === 2 || owners.size === 3) shared++;
      else throw new Error(`Unexpected owner count for ${brand.name}: ${owners.size}`);
    }

    expect(single).toBe(20);
    expect(shared).toBe(5);
    expect(assignedPrimaryEmployees.size).toBe(32);
  });

  it("includes the planted Tamil CS case on 26 Jan (with a trained backup for other days) and 16 Jan demo change", () => {
    const data = createSeedData();

    const tamilSpecialists = data.employees.filter((e) =>
      e.skills.includes("Tamil CS")
    );
    expect(tamilSpecialists.length).toBe(2);
    for (const emp of tamilSpecialists) {
      const tamilLeave = data.leaves.find(
        (l) => l.employee_id === emp.id && l.date === "2027-01-26"
      );
      expect(tamilLeave?.status).toBe("approved");
    }

    const demoLeave = data.leaves.find(
      (l) => l.date === "2027-01-16" && l.status === "pending"
    );
    expect(demoLeave).toBeTruthy();

    expect(data.holidays.map((h) => h.date)).toEqual(["2027-01-01", "2027-01-26"]);
  });
});
