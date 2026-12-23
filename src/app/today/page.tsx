"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import { useActiveRoster } from "@/components/useActiveRoster";
import { computeFairnessMetrics, formatShortDate } from "@/lib/scheduler";

export default function TodayPage() {
  const { data, loading, error, activePodId, month } = useCoverLine();
  const active = useActiveRoster();
  const [selectedDate, setSelectedDate] = useState("2027-01-26");

  const effectiveDate = useMemo(() => {
    if (active.days.includes(selectedDate)) return selectedDate;
    return active.days[0] ?? `${month}-01`;
  }, [active.days, selectedDate, month]);

  const maps = useMemo(() => {
    const emps = new Map((data?.employees ?? []).map((e) => [e.id, e]));
    const pods = new Map((data?.pods ?? []).map((p) => [p.id, p]));
    const brands = new Map((data?.brands ?? []).map((b) => [b.id, b]));
    const bps = new Map((data?.brand_processes ?? []).map((bp) => [bp.id, bp]));
    return { emps, pods, brands, bps };
  }, [data]);

  const fairnessRows = useMemo(() => {
    if (!data || !active.roster) return [];
    return computeFairnessMetrics(
      {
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
      },
      active.rosterDays,
      active.duties,
      activePodId
    );
  }, [data, active, month, activePodId]);

  const dayRows = useMemo(() => {
    if (!data || !active.roster) return { working: [], off: [], gaps: [] };
    const visibleEmps = data.employees.filter(
      (e) => e.active && (!activePodId || e.pod_id === activePodId)
    );
    const empIds = new Set(visibleEmps.map((e) => e.id));
    const visibleBrandIds = new Set(
      data.brands
        .filter((b) => !activePodId || b.pod_id === activePodId)
        .map((b) => b.id)
    );

    const rds = active.rosterDays.filter(
      (rd) => rd.date === effectiveDate && empIds.has(rd.employee_id)
    );
    const dutiesByRd = new Map<string, typeof active.duties>();
    for (const d of active.duties) {
      const list = dutiesByRd.get(d.roster_day_id) ?? [];
      list.push(d);
      dutiesByRd.set(d.roster_day_id, list);
    }

    const working = rds
      .filter((rd) => rd.status === "working")
      .map((rd) => ({ rd, duties: dutiesByRd.get(rd.id) ?? [] }));
    const off = rds.filter((rd) => rd.status !== "working");
    const gaps = active.hardViolations.filter(
      (v) =>
        v.date === effectiveDate &&
        (v.code === "GAP" || v.code === "UNDERSTAFFED") &&
        (!v.brand_id || visibleBrandIds.has(v.brand_id))
    );

    return { working, off, gaps };
  }, [data, active, activePodId, effectiveDate]);

  if (loading && !data) {
    return (
      <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
        Loading today&apos;s view...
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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">
            Today — {formatShortDate(effectiveDate)}
          </h1>
          <p className="text-sm text-ink-muted">
            Who is working, who is off, today&apos;s gaps, and the risk radar.
          </p>
        </div>

        <label className="text-sm inline-flex items-center gap-2 bg-sheet border border-line rounded px-2.5 h-9">
          <span className="text-ink-muted">Date</span>
          <input
            type="date"
            value={effectiveDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-transparent outline-none"
          />
        </label>
      </div>

      {/* Today's gaps */}
      {dayRows.gaps.length > 0 && (
        <div className="bg-[#FDEBF1] border border-raspberry rounded p-4 space-y-2">
          <h2 className="font-display font-bold text-base text-raspberry">
            {dayRows.gaps.length} gap{dayRows.gaps.length === 1 ? "" : "s"} on{" "}
            {formatShortDate(effectiveDate)}
          </h2>
          <ul className="space-y-1 text-sm">
            {dayRows.gaps.map((g) => (
              <li key={g.id}>{g.message}</li>
            ))}
          </ul>
        </div>
      )}

      {!active.roster ? (
        <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
          No roster generated for {month} yet.{" "}
          <Link href="/" className="text-ultramarine font-bold hover:underline">
            Generate on Coverage →
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="bg-sheet border border-line rounded overflow-hidden">
            <div className="px-4 py-2.5 border-b border-line bg-mist/60 text-xs font-bold text-ink-muted">
              Working ({dayRows.working.length})
            </div>
            <ul className="divide-y divide-line text-sm max-h-[460px] overflow-y-auto">
              {dayRows.working.map(({ rd, duties }) => {
                const emp = maps.emps.get(rd.employee_id);
                return (
                  <li key={rd.id} className="px-4 py-2.5 space-y-0.5">
                    <div className="flex justify-between gap-2">
                      <span className="font-bold">{emp?.name ?? rd.employee_id}</span>
                      <span className="text-xs text-ink-muted">
                        {emp ? `${emp.shift_start}–${emp.shift_end}` : ""}
                      </span>
                    </div>
                    <div className="text-xs text-ink-muted">
                      {duties.length === 0
                        ? "Available (no assigned duties)"
                        : duties
                            .map((d) => {
                              const bp = maps.bps.get(d.brand_process_id);
                              const brand = bp ? maps.brands.get(bp.brand_id) : null;
                              return `${brand?.name ?? ""} ${bp?.process ?? ""}${
                                d.is_cover ? " (cover)" : ""
                              }`;
                            })
                            .join(", ")}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="bg-sheet border border-line rounded overflow-hidden">
            <div className="px-4 py-2.5 border-b border-line bg-mist/60 text-xs font-bold text-ink-muted">
              Off / Holiday / Leave ({dayRows.off.length})
            </div>
            <ul className="divide-y divide-line text-sm max-h-[460px] overflow-y-auto">
              {dayRows.off.length === 0 ? (
                <li className="px-4 py-4 text-ink-muted">Everyone is working today.</li>
              ) : (
                dayRows.off.map((rd) => {
                  const emp = maps.emps.get(rd.employee_id);
                  return (
                    <li key={rd.id} className="px-4 py-2.5 space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-bold">{emp?.name ?? rd.employee_id}</span>
                        <span className="text-xs font-bold uppercase text-ink-muted">
                          {rd.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-xs text-ink-muted">{rd.reason}</div>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Risk Radar */}
      <div className="bg-sheet border border-line rounded p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-marigold" />
          <h2 className="font-display font-bold text-base">
            Risk radar ({active.riskRadar.length})
          </h2>
        </div>
        {active.riskRadar.length === 0 ? (
          <p className="text-sm text-ink-muted">No structural or date risks detected.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {active.riskRadar.slice(0, 10).map((risk) => (
              <li key={risk.id} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                <span>
                  <Link
                    href={`/brands/${risk.brand_id}`}
                    className="font-bold hover:text-ultramarine hover:underline"
                  >
                    {risk.brand_name}
                  </Link>{" "}
                  ({risk.process}) — {risk.reason}
                </span>
                <span
                  className={`text-xs font-bold whitespace-nowrap ${
                    risk.severity === "critical" ? "text-raspberry" : "text-ink-muted"
                  }`}
                >
                  {risk.date ? formatShortDate(risk.date) : "Single owner"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Fairness Meter */}
      {active.roster && fairnessRows.length > 0 && (
        <div className="bg-sheet border border-line rounded overflow-x-auto">
          <div className="px-4 py-2.5 border-b border-line bg-mist/60 text-xs font-bold text-ink-muted">
            Fairness meter — {month} (Sundays/holidays worked, cover duties, comp-offs owed)
          </div>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted">
                <th className="py-2.5 px-3 font-bold">Employee</th>
                <th className="py-2.5 px-3 font-bold">Pod</th>
                <th className="py-2.5 px-3 font-bold text-right">Sun / Holidays</th>
                <th className="py-2.5 px-3 font-bold text-right">Cover duties</th>
                <th className="py-2.5 px-3 font-bold text-right">Comp-offs owed</th>
                <th className="py-2.5 px-3 font-bold text-right">Working days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {fairnessRows.map((row) => (
                <tr key={row.employee_id} className="hover:bg-mist/30">
                  <td className="py-2 px-3 font-bold whitespace-nowrap">
                    {row.employee_name}
                  </td>
                  <td className="py-2 px-3 text-ink-muted whitespace-nowrap">
                    {maps.pods.get(row.pod_id)?.name ?? row.pod_id}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {row.sundays_and_holidays_worked}
                  </td>
                  <td className="py-2 px-3 text-right">{row.cover_duties}</td>
                  <td className="py-2 px-3 text-right font-bold">
                    {row.comp_offs_owed > 0 ? (
                      <span className="text-pine">{row.comp_offs_owed}</span>
                    ) : (
                      <span className="text-ink-muted">0</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right text-ink-muted">
                    {row.total_working_days}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
