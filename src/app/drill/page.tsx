"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { GraduationCap, Play, ShieldAlert } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import {
  computeCrossTrainingSuggestions,
  computeFragilityScores,
  formatShortDate,
  runAbsenceDrill,
  type AbsenceDrillResult,
} from "@/lib/scheduler";

export default function DrillPage() {
  const { data, loading, error, activePodId, month } = useCoverLine();

  const [empId, setEmpId] = useState("emp-01");
  const [startDate, setStartDate] = useState("2027-01-16");
  const [endDate, setEndDate] = useState("2027-01-20");
  const [drillResult, setDrillResult] = useState<AbsenceDrillResult | null>(null);

  const visibleEmployees = useMemo(
    () =>
      (data?.employees ?? []).filter(
        (e) => e.active && (!activePodId || e.pod_id === activePodId)
      ),
    [data, activePodId]
  );

  const selectedEmpId = useMemo(() => {
    if (visibleEmployees.some((e) => e.id === empId)) return empId;
    return visibleEmployees[0]?.id ?? "";
  }, [visibleEmployees, empId]);

  const scheduleInput = useMemo(() => {
    if (!data) return null;
    return {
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
    };
  }, [data, month]);

  const fragility = useMemo(() => {
    if (!scheduleInput) return [];
    return computeFragilityScores(scheduleInput, activePodId);
  }, [scheduleInput, activePodId]);

  const suggestions = useMemo(() => {
    if (!scheduleInput) return [];
    return computeCrossTrainingSuggestions(scheduleInput, activePodId, 10);
  }, [scheduleInput, activePodId]);

  function handleRunDrill(e: React.FormEvent) {
    e.preventDefault();
    if (!scheduleInput || !selectedEmpId) return;
    setDrillResult(
      runAbsenceDrill(scheduleInput, selectedEmpId, startDate, endDate)
    );
  }

  if (loading && !data) {
    return (
      <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
        Loading drill tools...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-sheet border border-raspberry rounded p-6 text-sm text-raspberry">
        {error ?? "Unable to load data."}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight">
          Absence drill &amp; fragility
        </h1>
        <p className="text-sm text-ink-muted">
          Simulate any absence without saving anything, inspect single-owner fragility, and see which cross-training removes the most risk.
        </p>
      </div>

      {/* Absence Drill Simulator */}
      <div className="bg-sheet border border-line rounded p-4 space-y-4">
        <div className="flex items-center gap-2 border-b border-line pb-2.5">
          <ShieldAlert className="w-4 h-4 text-raspberry" />
          <h2 className="font-display font-bold text-base">
            Absence drill simulator
          </h2>
        </div>

        <form
          onSubmit={handleRunDrill}
          className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
        >
          <label className="text-sm space-y-1">
            <span className="font-bold">Employee</span>
            <select
              value={selectedEmpId}
              onChange={(e) => setEmpId(e.target.value)}
              className="w-full h-9 border border-line rounded px-2 bg-sheet"
            >
              {visibleEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm space-y-1">
            <span className="font-bold">From date</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-9 border border-line rounded px-2 bg-sheet"
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="font-bold">To date</span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full h-9 border border-line rounded px-2 bg-sheet"
            />
          </label>
          <button
            type="submit"
            className="h-9 px-4 rounded bg-ultramarine text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Run drill
          </button>
        </form>

        {drillResult && (
          <div className="pt-2 border-t border-line space-y-2 text-sm">
            {drillResult.breaks.length === 0 ? (
              <div className="p-3 rounded border border-pine bg-pine/10 text-pine font-bold">
                Safe: {drillResult.employee_name}&apos;s absence from{" "}
                {formatShortDate(drillResult.start_date)} to{" "}
                {formatShortDate(drillResult.end_date)} causes 0 broken brand-days.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="p-3 rounded border border-raspberry bg-[#FDEBF1] text-raspberry font-bold">
                  {drillResult.affected_brand_count} brand
                  {drillResult.affected_brand_count === 1 ? "" : "s"} break across{" "}
                  {drillResult.breaks.length} process-days if{" "}
                  {drillResult.employee_name} is away (nothing saved).
                </div>
                <ul className="divide-y divide-line border border-line rounded max-h-60 overflow-y-auto text-xs">
                  {drillResult.breaks.map((b) => (
                    <li
                      key={`${b.brand_process_id}-${b.date}`}
                      className="px-3 py-2 flex justify-between gap-2"
                    >
                      <span>{b.reason}</span>
                      <span className="font-bold text-raspberry whitespace-nowrap">
                        {formatShortDate(b.date)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cross-Training Advisor */}
      <div className="bg-sheet border border-line rounded p-4 space-y-3">
        <div className="flex items-center gap-2 border-b border-line pb-2.5">
          <GraduationCap className="w-4 h-4 text-ultramarine" />
          <h2 className="font-display font-bold text-base">
            Cross-training advisor
          </h2>
        </div>

        {suggestions.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Every active process in this view already has enough eligible backup coverage.
          </p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {suggestions.map((s) => (
              <li
                key={s.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <span>{s.label}</span>
                <Link
                  href="/setup"
                  className="text-xs font-bold text-ultramarine hover:underline whitespace-nowrap"
                >
                  Add backup in Setup →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Brand Fragility Scores */}
      <div className="bg-sheet border border-line rounded overflow-x-auto">
        <div className="px-4 py-2.5 border-b border-line bg-mist/60 text-xs font-bold text-ink-muted">
          Fragility score by brand — sorted by risk ({month})
        </div>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-line text-left text-xs text-ink-muted">
              <th className="py-2.5 px-3 font-bold">Brand</th>
              <th className="py-2.5 px-3 font-bold">Primary owner(s)</th>
              <th className="py-2.5 px-3 font-bold">Risky days</th>
              <th className="py-2.5 px-3 font-bold w-56">Fragility</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {fragility.map((row) => (
              <tr key={row.brand_id} className="hover:bg-mist/30">
                <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                  <Link
                    href={`/brands/${row.brand_id}`}
                    className="hover:text-ultramarine hover:underline"
                  >
                    {row.brand_name}
                  </Link>
                </td>
                <td className="py-2.5 px-3 text-ink-muted">
                  {row.primary_owner_names.join(", ") || "—"}
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  {row.risky_days} / {row.required_days} days
                </td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2.5 bg-mist rounded-[2px] overflow-hidden">
                      <div
                        className={`h-full ${
                          row.fragility_pct >= 50
                            ? "bg-raspberry"
                            : row.fragility_pct > 0
                              ? "bg-marigold"
                              : "bg-pine"
                        }`}
                        style={{ width: `${row.fragility_pct}%` }}
                      />
                    </div>
                    <span
                      className={`text-xs font-bold w-10 text-right ${
                        row.fragility_pct >= 50
                          ? "text-raspberry"
                          : row.fragility_pct > 0
                            ? "text-ink"
                            : "text-pine"
                      }`}
                    >
                      {row.fragility_pct}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
