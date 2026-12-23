"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  Play,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import { useActiveRoster } from "@/components/useActiveRoster";
import {
  computeBrandRibbon,
  computeRescueOptions,
  formatShortDate,
  type ChangeMessage,
  type RescueOption,
  type RibbonDaySummary,
} from "@/lib/scheduler";

export default function CoveragePage() {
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

  const [podFilter, setPodFilter] = useState<string>("all");
  const [processFilter, setProcessFilter] = useState<string>("all");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [selected, setSelected] = useState<{
    brandId: string;
    brandName: string;
    summary: RibbonDaySummary;
  } | null>(null);

  // Publish gate state
  const [showPublish, setShowPublish] = useState(false);
  const [publishReason, setPublishReason] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Rescue fix state
  const [applyingRescue, setApplyingRescue] = useState<string | null>(null);
  const [changeMessages, setChangeMessages] = useState<ChangeMessage[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const effectivePodFilter = activePodId ?? (podFilter === "all" ? null : podFilter);
  const effectiveProcessFilter = processFilter === "all" ? null : processFilter;

  const allProcesses = useMemo(() => {
    const set = new Set<string>();
    for (const bp of data?.brand_processes ?? []) set.add(bp.process);
    return [...set].sort();
  }, [data]);

  const holidayMap = useMemo(
    () => new Map((data?.holidays ?? []).map((h) => [h.date, h.name])),
    [data]
  );

  const visibleBrands = useMemo(() => {
    if (!data) return [];
    return data.brands.filter((b) => {
      if (effectivePodFilter && b.pod_id !== effectivePodFilter) return false;
      if (effectiveProcessFilter) {
        return data.brand_processes.some(
          (bp) => bp.brand_id === b.id && bp.process === effectiveProcessFilter
        );
      }
      return true;
    });
  }, [data, effectivePodFilter, effectiveProcessFilter]);

  const ribbonRows = useMemo(() => {
    if (!data || !active.roster) return [];
    return visibleBrands.map((brand) => ({
      brand,
      cells: computeBrandRibbon(
        brand.id,
        active.days,
        data,
        active.rosterDays,
        active.duties,
        active.violations,
        month,
        effectiveProcessFilter
      ),
    }));
  }, [
    data,
    active.roster,
    active.days,
    active.rosterDays,
    active.duties,
    active.violations,
    visibleBrands,
    month,
    effectiveProcessFilter,
  ]);

  const visibleGapCount = useMemo(() => {
    const brandIds = new Set(visibleBrands.map((b) => b.id));
    return active.hardViolations.filter(
      (v) =>
        (v.code === "GAP" || v.code === "UNDERSTAFFED") &&
        v.brand_id &&
        brandIds.has(v.brand_id)
    ).length;
  }, [active.hardViolations, visibleBrands]);

  const rescueOptionsByGap = useMemo(() => {
    const map = new Map<string, RescueOption[]>();
    if (!data || !selected || selected.summary.gapViolations.length === 0) return map;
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
    };
    for (const v of selected.summary.gapViolations) {
      if (!v.date || !v.brand_process_id) continue;
      map.set(
        v.id,
        computeRescueOptions(
          scheduleInput,
          active.rosterDays,
          active.duties,
          v.date,
          v.brand_process_id
        )
      );
    }
    return map;
  }, [data, selected, month, active.rosterDays, active.duties]);

  async function handleGenerate() {
    setGenerating(true);
    setGenError(null);
    setSelected(null);
    try {
      await generateRosterForMonth(month);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Failed to generate roster");
    } finally {
      setGenerating(false);
    }
  }

  async function handlePublish() {
    setPublishing(true);
    setPublishError(null);
    try {
      const res = await fetch("/api/rosters/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          actor: actor.label,
          actorMode: actor.mode,
          reason: publishReason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Publish failed");
      setShowPublish(false);
      setPublishReason("");
      await refreshData();
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setPublishing(false);
    }
  }

  async function handleApplyRescue(opt: RescueOption) {
    setApplyingRescue(opt.id);
    setGenError(null);
    try {
      const res = await fetch("/api/rosters/rescue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          kind: opt.kind,
          employee_id: opt.employee_id,
          date: opt.date,
          brand_process_id: opt.brand_process_id,
          swap_to_date: opt.swap_to_date,
          actor: actor.label,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to apply fix");
      if (json.messages && json.messages.length > 0) {
        setChangeMessages(json.messages);
      }
      await refreshData();
      setSelected(null);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Failed to apply fix");
    } finally {
      setApplyingRescue(null);
    }
  }

  function copyMessage(msg: ChangeMessage) {
    void navigator.clipboard.writeText(msg.text);
    setCopiedId(msg.employee_id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  if (loading && !data) {
    return (
      <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
        Loading CoverLine...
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

  const criticalRisks = active.riskRadar.filter((r) => r.severity === "critical");
  const warningRisks = active.riskRadar.filter((r) => r.severity === "warning");
  const totalHardCount = active.hardViolations.length;

  return (
    <div className="space-y-4">
      {/* Top toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-display font-bold tracking-tight">
              Coverage ribbons
            </h1>
            {active.roster && (
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded border ${
                  active.roster.status === "published"
                    ? "bg-pine/15 text-pine border-pine"
                    : active.roster.status === "published_with_gaps"
                      ? "bg-[#FDEBF1] text-raspberry border-raspberry"
                      : "bg-mist text-ink-muted border-line"
                }`}
              >
                {active.roster.status === "published_with_gaps"
                  ? "Published with gaps"
                  : active.roster.status === "published"
                    ? "Published"
                    : "Draft"}
              </span>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {active.roster
              ? `${month} roster v${active.roster.version} — ${
                  visibleGapCount === 0
                    ? "every line is continuous"
                    : `${visibleGapCount} gap${visibleGapCount === 1 ? "" : "s"} to fix`
                }.`
              : "No roster generated for this month yet. Review the risk radar below, then click Generate."}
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
                setSelected(null);
              }}
              className="bg-transparent outline-none text-ink"
              aria-label="Select month"
            />
          </label>

          {!activePodId && (
            <select
              value={podFilter}
              onChange={(e) => setPodFilter(e.target.value)}
              className="h-9 px-2.5 bg-sheet border border-line rounded text-sm"
              aria-label="Filter by pod"
            >
              <option value="all">All pods</option>
              {data.pods.map((pod) => (
                <option key={pod.id} value={pod.id}>
                  {pod.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={processFilter}
            onChange={(e) => setProcessFilter(e.target.value)}
            className="h-9 px-2.5 bg-sheet border border-line rounded text-sm"
            aria-label="Filter by process"
          >
            <option value="all">All processes</option>
            {allProcesses.map((proc) => (
              <option key={proc} value={proc}>
                {proc}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="h-9 px-3.5 rounded bg-ultramarine text-white text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {active.roster ? (
              <RefreshCw className={`w-3.5 h-3.5 ${generating ? "animate-spin" : ""}`} />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            {generating
              ? "Generating..."
              : active.roster
                ? "Regenerate"
                : "Generate"}
          </button>

          {active.roster && (
            <button
              type="button"
              onClick={() => {
                setPublishError(null);
                setShowPublish((v) => !v);
              }}
              disabled={actor.mode === "pod_lead"}
              title={
                actor.mode === "pod_lead"
                  ? "Pod leads cannot publish. Switch to Operations manager."
                  : "Publish roster"
              }
              className="h-9 px-3.5 rounded bg-ink text-white text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Publish
            </button>
          )}
        </div>
      </div>

      {/* Publish Gate */}
      {showPublish && active.roster && (
        <div className="bg-sheet border border-ink rounded p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base">
                Publish {month} roster v{active.roster.version}
              </h2>
              <p className="text-sm text-ink-muted">
                {totalHardCount === 0
                  ? "Zero hard violations found. Ready to publish."
                  : `Warning: ${totalHardCount} hard issue(s) remain unresolved. You must provide a written reason to publish with gaps.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPublish(false)}
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              aria-label="Close publish gate"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {publishError && (
            <div className="text-sm text-raspberry bg-[#FDEBF1] border border-raspberry rounded px-3 py-2">
              {publishError}
            </div>
          )}

          <label className="block text-sm space-y-1">
            <span className="font-bold">
              {totalHardCount > 0
                ? "Reason for publishing with gaps (required, saved in change log)"
                : "Publish note (optional)"}
            </span>
            <input
              value={publishReason}
              onChange={(e) => setPublishReason(e.target.value)}
              placeholder="e.g. Kaveri Craft client notified of Tamil CS gap on 26 Jan"
              className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className={`h-9 px-4 rounded text-white text-sm font-bold cursor-pointer disabled:opacity-50 ${
                totalHardCount > 0 ? "bg-raspberry" : "bg-pine"
              }`}
            >
              {publishing
                ? "Publishing..."
                : totalHardCount > 0
                  ? "Publish with gaps"
                  : "Publish roster"}
            </button>
            <button
              type="button"
              onClick={() => setShowPublish(false)}
              className="h-9 px-4 rounded border border-line bg-sheet text-sm cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Copyable Change Messages after a rescue fix */}
      {changeMessages.length > 0 && (
        <div className="bg-sheet border border-pine rounded p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-pine">
              Fix applied — copyable change messages
            </h2>
            <button
              type="button"
              onClick={() => setChangeMessages([])}
              className="text-xs text-ink-muted hover:text-ink cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {changeMessages.map((msg) => (
              <div
                key={msg.employee_id}
                className="border border-line rounded p-3 bg-mist/40 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{msg.employee_name}</span>
                  <button
                    type="button"
                    onClick={() => copyMessage(msg)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-ultramarine hover:underline cursor-pointer"
                  >
                    {copiedId === msg.employee_id ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy text
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-xs whitespace-pre-wrap font-sans text-ink-muted">
                  {msg.text}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {genError && (
        <div className="bg-[#FDEBF1] border border-raspberry text-raspberry rounded px-3.5 py-2.5 text-sm">
          {genError}
        </div>
      )}

      {/* Pre-generation Risk Radar */}
      {!active.roster && (
        <div className="bg-sheet border border-line rounded p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-marigold" />
              <h2 className="font-display font-bold text-base">
                Risk radar for {month}
              </h2>
            </div>
            <span className="text-xs text-ink-muted">
              {criticalRisks.length} critical · {warningRisks.length} single-owner
            </span>
          </div>

          {criticalRisks.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-raspberry">
                Cannot be covered with current leave &amp; assignments
              </h3>
              <ul className="divide-y divide-line border border-raspberry rounded bg-[#FDEBF1]/50 text-sm">
                {criticalRisks.map((risk) => (
                  <li
                    key={risk.id}
                    className="px-3 py-2 flex flex-col sm:flex-row sm:justify-between gap-1"
                  >
                    <span>
                      <strong>{risk.brand_name}</strong> ({risk.process}) —{" "}
                      {risk.reason}
                    </span>
                    {risk.date && (
                      <span className="text-xs font-bold text-raspberry whitespace-nowrap">
                        {formatShortDate(risk.date)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {warningRisks.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Brands with no trained backup
              </h3>
              <ul className="divide-y divide-line border border-line rounded text-sm">
                {warningRisks.map((risk) => (
                  <li
                    key={risk.id}
                    className="px-3 py-2 flex flex-col sm:flex-row sm:justify-between gap-1"
                  >
                    <span>
                      <Link
                        href={`/brands/${risk.brand_id}`}
                        className="font-bold hover:text-ultramarine hover:underline"
                      >
                        {risk.brand_name}
                      </Link>{" "}
                      ({risk.process}) — {risk.reason}
                    </span>
                    <Link
                      href="/setup"
                      className="text-xs text-ultramarine font-bold hover:underline whitespace-nowrap"
                    >
                      Assign backup →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {active.riskRadar.length === 0 && (
            <p className="text-sm text-ink-muted">
              No pre-generation risks detected for {month}. Click Generate to build the roster.
            </p>
          )}
        </div>
      )}

      {/* Main Coverage Ribbons + Right Detail Drawer with Rescue Options */}
      {active.roster && (
        <div className="flex flex-col xl:flex-row gap-4 items-start">
          <div className="flex-1 min-w-0 w-full bg-sheet border border-line rounded overflow-hidden">
            <div className="px-4 py-2 border-b border-line bg-mist/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 h-2.5 bg-ultramarine rounded-[1px]" />
                  Primary owner
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 h-2.5 pattern-backup rounded-[1px]" />
                  Backup cover
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 h-2.5 pattern-gap rounded-[1px]" />
                  Gap / short
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-4 h-2.5 bg-mist border border-line rounded-[1px]" />
                  Not scheduled
                </span>
              </div>
              <Link
                href="/roster"
                className="text-ultramarine font-bold hover:underline"
              >
                Open month grid →
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-line bg-sheet">
                    <th className="sticky left-0 z-10 bg-sheet text-left px-3 py-2 font-bold text-ink border-r border-line min-w-[160px]">
                      Brand
                    </th>
                    {active.days.map((date) => {
                      const dayNum = Number(date.slice(8, 10));
                      const isHol = holidayMap.has(date);
                      return (
                        <th
                          key={date}
                          title={isHol ? `${date} (${holidayMap.get(date)})` : date}
                          className={`px-0.5 py-2 text-center font-normal min-w-[22px] ${
                            isHol
                              ? "text-raspberry font-bold bg-[#FDEBF1]/60"
                              : "text-ink-muted"
                          }`}
                        >
                          {dayNum}
                        </th>
                      );
                    })}
                    <th className="px-3 py-2 text-right font-bold text-ink border-l border-line min-w-[68px]">
                      Gaps
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ribbonRows.map(({ brand, cells }) => {
                    const rowGaps = cells.filter((c) => c.state === "gap").length;
                    return (
                      <tr key={brand.id} className="hover:bg-mist/30">
                        <td className="sticky left-0 z-10 bg-sheet px-3 py-2 border-r border-line">
                          <Link
                            href={`/brands/${brand.id}`}
                            className="font-bold text-sm text-ink hover:text-ultramarine hover:underline block truncate"
                          >
                            {brand.name}
                          </Link>
                        </td>
                        {cells.map((cell) => {
                          const isSelected =
                            selected?.brandId === brand.id &&
                            selected?.summary.date === cell.date;
                          const cls =
                            cell.state === "primary"
                              ? "bg-ultramarine"
                              : cell.state === "backup"
                                ? "pattern-backup"
                                : cell.state === "gap"
                                  ? "pattern-gap"
                                  : "bg-mist/60";
                          return (
                            <td key={cell.date} className="p-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelected({
                                    brandId: brand.id,
                                    brandName: brand.name,
                                    summary: cell,
                                  })
                                }
                                title={`${brand.name} · ${formatShortDate(cell.date)}: ${cell.state}`}
                                aria-label={`${brand.name} ${formatShortDate(cell.date)} ${cell.state}`}
                                className={`block w-full h-5 rounded-[2px] cursor-pointer transition-opacity hover:opacity-80 ${cls} ${
                                  isSelected ? "ring-2 ring-ink ring-offset-1" : ""
                                }`}
                              />
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-right border-l border-line font-bold">
                          {rowGaps > 0 ? (
                            <span className="text-raspberry">{rowGaps}</span>
                          ) : (
                            <span className="text-pine">0</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Detail Drawer */}
          <aside className="w-full xl:w-[340px] shrink-0 bg-sheet border border-line rounded p-4 space-y-3">
            {!selected ? (
              <div className="space-y-2">
                <h2 className="font-display font-bold text-base">
                  Cell details &amp; fixes
                </h2>
                <p className="text-sm text-ink-muted">
                  Click any break on a ribbon to open rescue options, or click any covered block to see who is on duty and why.
                </p>
                {active.hardViolations.length > 0 && (
                  <div className="pt-2 border-t border-line space-y-1.5">
                    <div className="text-xs font-bold uppercase text-raspberry">
                      {active.hardViolations.length} hard issue
                      {active.hardViolations.length === 1 ? "" : "s"} in {month}
                    </div>
                    <ul className="text-xs space-y-1.5 max-h-60 overflow-y-auto">
                      {active.hardViolations.slice(0, 12).map((v) => (
                        <li
                          key={v.id}
                          className="p-2 rounded border border-raspberry/40 bg-[#FDEBF1]/50 text-ink"
                        >
                          {v.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-line pb-2">
                  <div>
                    <Link
                      href={`/brands/${selected.brandId}`}
                      className="font-display font-bold text-base hover:text-ultramarine hover:underline"
                    >
                      {selected.brandName}
                    </Link>
                    <div className="text-xs text-ink-muted">
                      {formatShortDate(selected.summary.date)}
                      {holidayMap.has(selected.summary.date)
                        ? ` · ${holidayMap.get(selected.summary.date)}`
                        : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="p-1 text-ink-muted hover:text-ink cursor-pointer"
                    aria-label="Close detail drawer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {selected.summary.state === "off" && (
                  <p className="text-sm text-ink-muted">
                    No processes are scheduled for this brand on{" "}
                    {formatShortDate(selected.summary.date)}.
                  </p>
                )}

                {selected.summary.gapViolations.length > 0 && (
                  <div className="space-y-3">
                    {selected.summary.gapViolations.map((v) => {
                      const opts = rescueOptionsByGap.get(v.id) ?? [];
                      return (
                        <div key={v.id} className="space-y-2">
                          <div className="p-2.5 rounded border border-raspberry bg-[#FDEBF1] text-xs text-ink">
                            {v.message}
                          </div>
                          <div className="text-xs font-bold uppercase text-ink-muted">
                            Rescue options ({opts.length})
                          </div>
                          {opts.length === 0 ? (
                            <p className="text-xs text-ink-muted">
                              No eligible rescue options found (everyone with this skill &amp; shift is unavailable or on approved leave).
                            </p>
                          ) : (
                            <ul className="space-y-2">
                              {opts.map((opt) => (
                                <li
                                  key={opt.id}
                                  className="p-2.5 rounded border border-line bg-mist/40 space-y-1.5 text-xs"
                                >
                                  <div className="font-bold text-ink">{opt.title}</div>
                                  <div className="text-ink-muted">{opt.side_effects}</div>
                                  <button
                                    type="button"
                                    disabled={applyingRescue === opt.id}
                                    onClick={() => handleApplyRescue(opt)}
                                    className="h-7 px-2.5 rounded bg-ultramarine text-white font-bold hover:opacity-95 cursor-pointer disabled:opacity-50"
                                  >
                                    {applyingRescue === opt.id
                                      ? "Applying..."
                                      : "Apply fix"}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {selected.summary.duties.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase text-ink-muted">
                      Scheduled duties
                    </div>
                    <ul className="space-y-2 text-xs">
                      {selected.summary.duties.map((d) => (
                        <li
                          key={d.duty.id}
                          className="p-2 rounded border border-line bg-mist/40 space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">
                              {d.process} — {d.employeeName}
                            </span>
                            {d.duty.is_cover && (
                              <span className="px-1.5 py-0.5 rounded bg-marigold/30 text-ink font-bold text-[10px]">
                                Backup
                              </span>
                            )}
                          </div>
                          <div className="text-ink-muted">{d.duty.reason}</div>
                        </li>
                      ))}
                    </ul>

                    {/* Handover card for cover duties */}
                    {selected.summary.duties.some((d) => d.duty.is_cover) &&
                      (() => {
                        const brandObj = data.brands.find(
                          (b) => b.id === selected.brandId
                        );
                        if (!brandObj) return null;
                        const procNames = data.brand_processes
                          .filter((bp) => bp.brand_id === brandObj.id)
                          .map((bp) => bp.process)
                          .join(", ");
                        return (
                          <div className="p-2.5 rounded border border-marigold bg-marigold/15 text-xs space-y-1">
                            <div className="font-bold text-ink">
                              Handover card — {brandObj.name}
                            </div>
                            <div>
                              <strong>Contact:</strong>{" "}
                              {brandObj.client_contact || "Not set"}
                            </div>
                            <div>
                              <strong>Processes:</strong> {procNames}
                            </div>
                            <div className="text-ink-muted">
                              {brandObj.handover_notes ||
                                "No handover notes recorded."}
                            </div>
                          </div>
                        );
                      })()}
                  </div>
                )}

                <div className="pt-2 border-t border-line flex items-center justify-between text-xs">
                  <Link
                    href={`/brands/${selected.brandId}`}
                    className="text-ultramarine font-bold hover:underline"
                  >
                    Open brand page →
                  </Link>
                  <Link
                    href="/roster"
                    className="text-ink-muted hover:text-ink hover:underline"
                  >
                    Edit in roster →
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
