"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Calendar, Lock, Play, X } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import { useActiveRoster } from "@/components/useActiveRoster";
import {
  buildRosterCsv,
  formatShortDate,
  statusLetter,
  type Violation,
} from "@/lib/scheduler";
import type { Duty, RosterDay, RosterDayStatus } from "@/lib/types";

type ViewMode = "company" | "pod" | "process" | "employee";

interface EditPreview {
  before: { hardCount: number; totalCount: number };
  after: { hardCount: number; totalCount: number };
  added: Violation[];
  resolved: Violation[];
  hasNewHardViolation: boolean;
}

export default function RosterPage() {
  const {
    data,
    loading,
    error,
    actor,
    activePodId,
    month,
    setMonth,
    generateRosterForMonth,
    refreshData,
  } = useCoverLine();
  const active = useActiveRoster();

  const [view, setView] = useState<ViewMode>("company");
  const [podFilter, setPodFilter] = useState("all");
  const [processFilter, setProcessFilter] = useState("all");
  const [empFilter, setEmpFilter] = useState("all");
  const [generating, setGenerating] = useState(false);

  // Selected cell drawer + manual edit state
  const [selectedCell, setSelectedCell] = useState<{
    employeeId: string;
    date: string;
    rd: RosterDay | null;
    duties: Duty[];
  } | null>(null);
  const [editStatus, setEditStatus] = useState<RosterDayStatus>("working");
  const [editBpIds, setEditBpIds] = useState<string[]>([]);
  const [editReason, setEditReason] = useState("");
  const [preview, setPreview] = useState<EditPreview | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  const effectivePod = activePodId ?? (podFilter === "all" ? null : podFilter);

  const allProcesses = useMemo(() => {
    const set = new Set<string>();
    for (const bp of data?.brand_processes ?? []) set.add(bp.process);
    return [...set].sort();
  }, [data]);

  const maps = useMemo(() => {
    const pods = new Map((data?.pods ?? []).map((p) => [p.id, p]));
    const emps = new Map((data?.employees ?? []).map((e) => [e.id, e]));
    const brands = new Map((data?.brands ?? []).map((b) => [b.id, b]));
    const bps = new Map((data?.brand_processes ?? []).map((bp) => [bp.id, bp]));
    return { pods, emps, brands, bps };
  }, [data]);

  const rdByEmpDate = useMemo(() => {
    const map = new Map<string, RosterDay>();
    for (const rd of active.rosterDays) {
      map.set(`${rd.employee_id}::${rd.date}`, rd);
    }
    return map;
  }, [active.rosterDays]);

  const dutiesByRdId = useMemo(() => {
    const map = new Map<string, Duty[]>();
    for (const d of active.duties) {
      const list = map.get(d.roster_day_id) ?? [];
      list.push(d);
      map.set(d.roster_day_id, list);
    }
    return map;
  }, [active.duties]);

  const visibleEmployees = useMemo(() => {
    if (!data) return [];
    return data.employees.filter((emp) => {
      if (!emp.active) return false;
      if (effectivePod && emp.pod_id !== effectivePod) return false;
      if (view === "employee" && empFilter !== "all" && emp.id !== empFilter) {
        return false;
      }
      if (view === "process" && processFilter !== "all") {
        return emp.skills.includes(processFilter);
      }
      return true;
    });
  }, [data, effectivePod, view, empFilter, processFilter]);

  function openCell(employeeId: string, date: string) {
    const rd = rdByEmpDate.get(`${employeeId}::${date}`) ?? null;
    const duties = rd ? dutiesByRdId.get(rd.id) ?? [] : [];
    setSelectedCell({ employeeId, date, rd, duties });
    setEditStatus(rd?.status ?? "working");
    setEditBpIds(duties.map((d) => d.brand_process_id));
    setEditReason("");
    setPreview(null);
    setEditError(null);
  }

  async function runEdit(previewOnly: boolean) {
    if (!selectedCell) return;
    if (!editReason.trim()) {
      setEditError("Enter a short reason before checking or saving this edit.");
      return;
    }
    setEditError(null);
    if (previewOnly) setChecking(true);
    else setSaving(true);

    try {
      const res = await fetch("/api/rosters/manual-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          employee_id: selectedCell.employeeId,
          date: selectedCell.date,
          status: editStatus,
          brand_process_ids: editBpIds,
          reason: editReason.trim(),
          actor: actor.label,
          previewOnly,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Edit check failed");
      setPreview({
        before: json.before,
        after: json.after,
        added: json.added,
        resolved: json.resolved,
        hasNewHardViolation: json.hasNewHardViolation,
      });

      if (!previewOnly) {
        await refreshData();
        setSelectedCell(null);
      }
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to edit cell");
    } finally {
      setChecking(false);
      setSaving(false);
    }
  }

  function cellStyle(status: RosterDayStatus, hasCover: boolean): string {
    switch (status) {
      case "working":
        return hasCover
          ? "pattern-backup text-ink font-bold"
          : "bg-ultramarine/10 text-ink";
      case "weekly_off":
        return "bg-mist text-ink-muted font-bold";
      case "holiday":
        return "bg-[#FDEBF1] text-raspberry font-bold";
      case "leave":
        return "bg-pine/15 text-pine font-bold";
      case "comp_off":
        return "bg-pine/25 text-pine font-bold";
    }
  }

  if (loading && !data) {
    return (
      <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
        Loading roster...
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">
            Roster grid
          </h1>
          <p className="text-sm text-ink-muted">
            Click any cell to see its stored &ldquo;Why?&rdquo; reason, preview a manual edit against the validator, and lock the cell.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-sheet border border-line rounded text-sm">
            <Calendar className="w-3.5 h-3.5 text-ink-muted" />
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setSelectedCell(null);
              }}
              className="bg-transparent outline-none text-ink"
            />
          </label>

          {active.roster && (
            <button
              type="button"
              onClick={() => {
                const csv = buildRosterCsv(data, active.rosterDays, active.duties);
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `coverline-${month}-roster.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="h-9 px-3 rounded border border-line bg-sheet hover:bg-mist text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}

          {!active.roster && (
            <button
              type="button"
              disabled={generating}
              onClick={async () => {
                setGenerating(true);
                try {
                  await generateRosterForMonth(month);
                } finally {
                  setGenerating(false);
                }
              }}
              className="h-9 px-3.5 rounded bg-ultramarine text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {generating ? "Generating..." : "Generate"}
            </button>
          )}
        </div>
      </div>

      {/* View switcher + filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-sheet border border-line rounded px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {(["company", "pod", "process", "employee"] as ViewMode[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-3 py-1.5 rounded text-xs font-bold capitalize cursor-pointer ${
                view === v
                  ? "bg-ink text-white"
                  : "text-ink-muted hover:text-ink hover:bg-mist"
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!activePodId && (view === "pod" || view === "company") && (
            <select
              value={podFilter}
              onChange={(e) => setPodFilter(e.target.value)}
              className="h-8 px-2 bg-sheet border border-line rounded"
              aria-label="Filter by pod"
            >
              <option value="all">All pods</option>
              {data.pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {view === "process" && (
            <select
              value={processFilter}
              onChange={(e) => setProcessFilter(e.target.value)}
              className="h-8 px-2 bg-sheet border border-line rounded"
              aria-label="Filter by process skill"
            >
              <option value="all">All skills</option>
              {allProcesses.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}

          {view === "employee" && (
            <select
              value={empFilter}
              onChange={(e) => setEmpFilter(e.target.value)}
              className="h-8 px-2 bg-sheet border border-line rounded"
              aria-label="Select employee"
            >
              <option value="all">All employees</option>
              {data.employees
                .filter((e) => !effectivePod || e.pod_id === effectivePod)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </select>
          )}

          <span className="text-ink-muted pl-2 border-l border-line">
            <strong>W</strong> working · <strong>O</strong> off · <strong>H</strong> holiday · <strong>L</strong> leave · <strong>C</strong> comp-off
          </span>
        </div>
      </div>

      {!active.roster ? (
        <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
          No roster generated for {month} yet. Click{" "}
          <strong>Generate</strong> above or on the{" "}
          <Link href="/" className="text-ultramarine font-bold hover:underline">
            Coverage
          </Link>{" "}
          screen.
        </div>
      ) : (
        <div className="flex flex-col xl:flex-row gap-4 items-start">
          {/* Month Grid */}
          <div className="flex-1 min-w-0 w-full bg-sheet border border-line rounded overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-line bg-mist/60">
                  <th className="sticky left-0 z-10 bg-mist text-left px-3 py-2 font-bold border-r border-line min-w-[170px]">
                    Employee
                  </th>
                  {active.days.map((date) => (
                    <th
                      key={date}
                      className="px-0.5 py-2 text-center font-normal text-ink-muted min-w-[26px]"
                    >
                      {Number(date.slice(8, 10))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleEmployees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-mist/20">
                    <td className="sticky left-0 z-10 bg-sheet px-3 py-2 border-r border-line">
                      <div className="font-bold text-ink truncate">{emp.name}</div>
                      <div className="text-[11px] text-ink-muted truncate">
                        {maps.pods.get(emp.pod_id)?.name} · {emp.shift_start}–{emp.shift_end}
                      </div>
                    </td>
                    {active.days.map((date) => {
                      const rd = rdByEmpDate.get(`${emp.id}::${date}`) ?? null;
                      const duties = rd ? dutiesByRdId.get(rd.id) ?? [] : [];
                      const hasCover = duties.some((d) => d.is_cover);
                      const status = rd?.status ?? "working";
                      const isSel =
                        selectedCell?.employeeId === emp.id &&
                        selectedCell?.date === date;
                      return (
                        <td key={date} className="p-0.5">
                          <button
                            type="button"
                            onClick={() => openCell(emp.id, date)}
                            title={`${emp.name} · ${formatShortDate(date)}: ${status}${
                              rd?.locked ? " (locked)" : ""
                            }`}
                            className={`relative w-full h-6 rounded-[2px] flex items-center justify-center text-[11px] cursor-pointer ${cellStyle(
                              status,
                              hasCover
                            )} ${isSel ? "ring-2 ring-ink" : ""}`}
                          >
                            {statusLetter(status)}
                            {rd?.locked && (
                              <Lock className="w-2.5 h-2.5 absolute -top-0.5 -right-0.5 text-ink bg-sheet rounded-full" />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Right Drawer: "Why?" + Manual Edit with Validator Diff */}
          <aside className="w-full xl:w-[360px] shrink-0 bg-sheet border border-line rounded p-4 space-y-3">
            {!selectedCell ? (
              <div className="space-y-2">
                <h2 className="font-display font-bold text-base">
                  Cell details &amp; manual edit
                </h2>
                <p className="text-sm text-ink-muted">
                  Click any day letter in the grid to inspect why it was scheduled that way, propose a manual edit, and see any hard violations before saving and locking.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-line pb-2">
                  <div>
                    <h2 className="font-display font-bold text-base">
                      {maps.emps.get(selectedCell.employeeId)?.name ??
                        selectedCell.employeeId}
                    </h2>
                    <div className="text-xs text-ink-muted">
                      {formatShortDate(selectedCell.date)}
                      {selectedCell.rd?.locked && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-ink font-bold">
                          <Lock className="w-3 h-3" /> Locked
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCell(null)}
                    className="p-1 text-ink-muted hover:text-ink cursor-pointer"
                    aria-label="Close cell drawer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Stored "Why?" */}
                <div className="p-2.5 rounded bg-mist/60 border border-line text-xs space-y-1">
                  <div className="font-bold text-ink">Why this cell?</div>
                  <div className="text-ink-muted">
                    {selectedCell.rd?.reason ||
                      "Regular scheduled working day."}
                  </div>
                </div>

                {selectedCell.duties.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-xs font-bold uppercase text-ink-muted">
                      Current duties
                    </div>
                    <ul className="space-y-1 text-xs">
                      {selectedCell.duties.map((d) => {
                        const bp = maps.bps.get(d.brand_process_id);
                        const brand = bp ? maps.brands.get(bp.brand_id) : null;
                        return (
                          <li
                            key={d.id}
                            className="p-2 rounded border border-line bg-sheet"
                          >
                            <div className="font-bold">
                              {brand?.name ?? d.brand_process_id} — {bp?.process}
                              {d.is_cover && (
                                <span className="ml-1.5 px-1 rounded bg-marigold/30 text-[10px]">
                                  cover
                                </span>
                              )}
                            </div>
                            <div className="text-ink-muted">{d.reason}</div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* Manual Edit Form */}
                <div className="pt-2 border-t border-line space-y-2.5">
                  <div className="text-xs font-bold uppercase text-ultramarine">
                    Manual edit (locks cell)
                  </div>

                  <label className="block text-xs space-y-1">
                    <span className="font-bold">Day status</span>
                    <select
                      value={editStatus}
                      onChange={(e) => {
                        setEditStatus(e.target.value as RosterDayStatus);
                        setPreview(null);
                      }}
                      className="w-full h-8 border border-line rounded px-2 bg-sheet"
                    >
                      <option value="working">W — Working</option>
                      <option value="weekly_off">O — Weekly off</option>
                      <option value="holiday">H — Holiday</option>
                      <option value="leave">L — Leave</option>
                      <option value="comp_off">C — Comp-off</option>
                    </select>
                  </label>

                  <div className="text-xs space-y-1">
                    <span className="font-bold block">Assigned duties</span>
                    <div className="max-h-40 overflow-y-auto border border-line rounded p-2 space-y-1 bg-sheet">
                      {data.brand_processes.map((bp) => {
                        const brand = maps.brands.get(bp.brand_id);
                        const checked = editBpIds.includes(bp.id);
                        return (
                          <label
                            key={bp.id}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setEditBpIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== bp.id)
                                    : [...prev, bp.id]
                                );
                                setPreview(null);
                              }}
                            />
                            <span className="truncate">
                              {brand?.name} — {bp.process}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <label className="block text-xs space-y-1">
                    <span className="font-bold">Reason (saved in change log)</span>
                    <input
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      placeholder="e.g. Swap shift with Dev"
                      className="w-full h-8 border border-line rounded px-2 bg-sheet"
                    />
                  </label>

                  {editError && (
                    <div className="text-xs text-raspberry border border-raspberry bg-[#FDEBF1] p-2 rounded">
                      {editError}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={checking}
                      onClick={() => runEdit(true)}
                      className="flex-1 h-8 rounded border border-ultramarine text-ultramarine text-xs font-bold hover:bg-ultramarine/5 cursor-pointer disabled:opacity-50"
                    >
                      {checking ? "Checking..." : "Check impact"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => runEdit(false)}
                      className="flex-1 h-8 rounded bg-ultramarine text-white text-xs font-bold hover:opacity-95 cursor-pointer disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Save & lock"}
                    </button>
                  </div>

                  {/* Before / After Validator Diff */}
                  {preview && (
                    <div className="p-2.5 rounded border border-line bg-mist/40 text-xs space-y-2">
                      <div className="flex justify-between font-bold">
                        <span>Before: {preview.before.hardCount} hard issues</span>
                        <span
                          className={
                            preview.after.hardCount > preview.before.hardCount
                              ? "text-raspberry"
                              : preview.after.hardCount < preview.before.hardCount
                                ? "text-pine"
                                : "text-ink"
                          }
                        >
                          After: {preview.after.hardCount} hard issues
                        </span>
                      </div>

                      {preview.added.length > 0 && (
                        <div className="space-y-1">
                          <div className="font-bold text-raspberry">
                            New issues ({preview.added.length})
                          </div>
                          {preview.added.map((v) => (
                            <div
                              key={v.id}
                              className="p-1.5 rounded border border-raspberry/50 bg-[#FDEBF1]"
                            >
                              <strong>{v.code}:</strong> {v.message}
                            </div>
                          ))}
                        </div>
                      )}

                      {preview.resolved.length > 0 && (
                        <div className="space-y-1">
                          <div className="font-bold text-pine">
                            Resolved ({preview.resolved.length})
                          </div>
                          {preview.resolved.map((v) => (
                            <div key={v.id} className="text-pine">
                              ✓ {v.message}
                            </div>
                          ))}
                        </div>
                      )}

                      {preview.added.length === 0 && preview.resolved.length === 0 && (
                        <div className="text-ink-muted">
                          No change in hard or soft violations.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
