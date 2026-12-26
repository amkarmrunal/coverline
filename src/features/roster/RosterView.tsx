"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Download, Lock, Play } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import { useActiveRoster } from "@/components/useActiveRoster";
import {
  buildRosterCsv,
  formatShortDate,
  statusLetter,
} from "@/lib/scheduler";
import type { Duty, RosterDay, RosterDayStatus } from "@/lib/data/types";
import { RosterCellDrawer, type EditPreview } from "./RosterCellDrawer";

type ViewMode = "company" | "pod" | "process" | "employee";

export function RosterView() {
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
          : "bg-transparent text-ink-muted/60 hover:bg-mist";
      case "weekly_off":
        return "bg-mist text-ink-muted font-bold";
      case "holiday":
        return "bg-[#F4E6E9] text-raspberry font-bold";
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
            Click any day to see why it was scheduled, make a manual edit, and lock it.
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

          <span className="text-ink-muted pl-2 border-l border-line font-mono text-[11px]">
            <strong>·</strong> working · <strong>B</strong> cover · <strong>O</strong> off · <strong>H</strong> holiday · <strong>L</strong> leave · <strong>C</strong> comp-off
          </span>
        </div>
      </div>

      {!active.roster ? (
        <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
          No roster for {month} yet. Click{" "}
          <strong>Generate</strong> above or open{" "}
          <Link href="/" className="text-ultramarine font-bold hover:underline">
            Plan
          </Link>{" "}
          to build one first.
        </div>
      ) : (
        <div className="flex flex-col xl:flex-row gap-4 items-start">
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
                            title={`${emp.name} · ${formatShortDate(date)}: ${
                              status === "working" && hasCover ? "backup cover" : status
                            }${rd?.locked ? " (locked)" : ""}`}
                            className={`relative w-full h-6 rounded-[2px] flex items-center justify-center font-mono text-[11px] cursor-pointer ${cellStyle(
                              status,
                              hasCover
                            )} ${isSel ? "ring-2 ring-ink" : ""}`}
                          >
                            {status === "working" ? (hasCover ? "B" : "·") : statusLetter(status)}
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

          <RosterCellDrawer
            selectedCell={selectedCell}
            employeeMap={maps.emps}
            brandMap={maps.brands}
            bpMap={maps.bps}
            allProcesses={data.brand_processes}
            editStatus={editStatus}
            setEditStatus={setEditStatus}
            editBpIds={editBpIds}
            setEditBpIds={setEditBpIds}
            editReason={editReason}
            setEditReason={setEditReason}
            editError={editError}
            preview={preview}
            setPreview={setPreview}
            checking={checking}
            saving={saving}
            onRunEdit={runEdit}
            onClose={() => setSelectedCell(null)}
          />
        </div>
      )}
    </div>
  );
}
