"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Play, RefreshCw, Send, Undo2 } from "lucide-react";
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
import type { Duty, RosterDay } from "@/lib/data/types";
import { ChangeMessagesPanel } from "@/features/changes/ChangeMessagesPanel";
import { PublishGatePanel } from "./PublishGatePanel";
import { CoverageDetailDrawer } from "./CoverageDetailDrawer";
import { CoverageLines } from "./CoverageLines";
import { ProblemsList, groupViolations } from "./ProblemsList";
import { TodayView } from "./TodayView";
import { BrandDetailView } from "@/features/brands/BrandDetailView";

export function PlanView() {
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

  const [podFilter, setPodFilter] = useState("all");
  const [processFilter, setProcessFilter] = useState("all");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [selected, setSelected] = useState<{
    brandId: string;
    brandName: string;
    summary: RibbonDaySummary;
  } | null>(null);

  const [showPublish, setShowPublish] = useState(false);
  const [publishReason, setPublishReason] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const [applyingRescue, setApplyingRescue] = useState<string | null>(null);
  const [changeMessages, setChangeMessages] = useState<ChangeMessage[]>([]);
  const [showToday, setShowToday] = useState(false);
  const [openBrandId, setOpenBrandId] = useState<string | null>(null);
  const [lastUndo, setLastUndo] = useState<{
    label: string;
    date: string;
    rosterDays: RosterDay[];
    duties: Duty[];
  } | null>(null);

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

  const grouped = useMemo(() => {
    if (!data || !scheduleInput || !active.roster) {
      return { mustFix: [], worthChecking: [] };
    }
    const brandIds = new Set(visibleBrands.map((b) => b.id));
    const filteredViolations = active.violations.filter(
      (v) => !v.brand_id || brandIds.has(v.brand_id)
    );
    return groupViolations(data, filteredViolations, (v) =>
      v.date && v.brand_process_id
        ? computeRescueOptions(
            scheduleInput,
            active.rosterDays,
            active.duties,
            v.date,
            v.brand_process_id
          )
        : []
    );
  }, [data, scheduleInput, active.roster, active.violations, active.rosterDays, active.duties, visibleBrands]);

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
  }, [data, active.roster, active.days, active.rosterDays, active.duties, active.violations, visibleBrands, month, effectiveProcessFilter]);

  const rescueOptionsByGap = useMemo(() => {
    const map = new Map<string, RescueOption[]>();
    if (!scheduleInput || !selected || selected.summary.gapViolations.length === 0) return map;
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
  }, [scheduleInput, selected, active.rosterDays, active.duties]);

  const isPublished =
    active.roster?.status === "published" ||
    active.roster?.status === "published_with_gaps";
  const currentStep = !active.roster
    ? 2
    : isPublished
      ? 4
      : grouped.mustFix.length > 0
        ? 3
        : 4;

  const todayDate = active.days.includes("2027-01-26")
    ? "2027-01-26"
    : active.days[0] ?? `${month}-01`;
  const todayWorking = active.roster
    ? active.rosterDays.filter((rd) => rd.date === todayDate && rd.status === "working").length
    : 0;
  const todayGaps = active.hardViolations.filter((v) => v.date === todayDate).length;

  async function handleGenerate() {
    if (active.roster) {
      const ok = window.confirm(
        `Regenerate the ${month} roster? Any locked days you edited manually will be kept.`
      );
      if (!ok) return;
    }
    setGenerating(true);
    setGenError(null);
    setSelected(null);
    try {
      await generateRosterForMonth(month);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not generate roster");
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
      if (!res.ok) throw new Error(json.error ?? "Could not apply fix");
      if (json.messages?.length) setChangeMessages(json.messages);
      if (json.undoSnapshot) {
        setLastUndo({
          label: opt.title,
          date: opt.date,
          rosterDays: json.undoSnapshot.rosterDays,
          duties: json.undoSnapshot.duties,
        });
      }
      await refreshData();
      setSelected(null);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not apply fix");
    } finally {
      setApplyingRescue(null);
    }
  }

  async function handleUndo() {
    if (!lastUndo) return;
    try {
      const res = await fetch("/api/rosters/rescue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          kind: "undo",
          employee_id: "undo",
          date: lastUndo.date,
          brand_process_id: "undo",
          actor: actor.label,
          undoSnapshot: {
            rosterDays: lastUndo.rosterDays,
            duties: lastUndo.duties,
          },
        }),
      });
      if (!res.ok) throw new Error("Could not undo fix");
      setLastUndo(null);
      await refreshData();
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not undo fix");
    }
  }

  if (loading && !data) {
    return <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">Loading CoverLine...</div>;
  }
  if (error || !data) {
    return <div className="bg-sheet border border-raspberry rounded p-6 text-sm text-raspberry">{error ?? "Unable to load data."}</div>;
  }

  const steps = [
    { num: 1, label: "Check setup" },
    { num: 2, label: "Generate" },
    { num: 3, label: "Fix problems" },
    { num: 4, label: "Publish" },
  ];

  const criticalRisks = active.riskRadar.filter((r) => r.severity === "critical");
  const warningRisks = active.riskRadar.filter((r) => r.severity === "warning");

  return (
    <div className="space-y-4">
      {/* Header with single next-action button */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Plan</h1>
          <div className="text-xs text-ink-muted flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
            {active.roster && (
              <span>
                Today ({formatShortDate(todayDate)}): <strong>{todayWorking}</strong> working
                {todayGaps > 0 ? <>, <strong className="text-raspberry">{todayGaps} gap{todayGaps === 1 ? "" : "s"}</strong></> : ", all covered"}.{" "}
                <button
                  type="button"
                  onClick={() => { setShowToday((v) => !v); setOpenBrandId(null); }}
                  className="text-ultramarine font-bold hover:underline cursor-pointer"
                >
                  {showToday ? "Hide day" : "View day →"}
                </button>
              </span>
            )}
            {!active.roster && (
              <span>Start by checking setup risks, then generate the month roster.</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-sheet border border-line rounded text-sm">
            <Calendar className="w-3.5 h-3.5 text-ink-muted" />
            <input
              type="month"
              value={month}
              onChange={(e) => { setMonth(e.target.value); setSelected(null); }}
              className="bg-transparent outline-none text-ink"
              aria-label="Select month"
            />
          </label>

          {active.roster && (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="h-9 px-3 rounded border border-line bg-sheet hover:bg-mist text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generating ? "animate-spin" : ""}`} />
              Regenerate
            </button>
          )}

          {/* ONE primary next-action button */}
          {!active.roster ? (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="h-9 px-4 rounded bg-ultramarine text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {generating ? "Generating..." : "Generate roster"}
            </button>
          ) : isPublished ? (
            <Link
              href="/changes"
              className="h-9 px-4 rounded bg-ultramarine text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              Something changed? Record it
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => { setPublishError(null); setShowPublish(true); }}
              disabled={actor.mode === "pod_lead"}
              title={actor.mode === "pod_lead" ? "Switch to Operations manager to publish." : "Publish roster"}
              className="h-9 px-4 rounded bg-ultramarine text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
              {grouped.mustFix.length > 0 ? "Publish with gaps" : "Publish"}
            </button>
          )}
        </div>
      </div>

      {/* 4-step stepper */}
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Plan steps">
        {steps.map((s) => {
          const done = s.num < currentStep || (s.num === 4 && isPublished);
          const activeStep = s.num === currentStep && !isPublished;
          return (
            <li
              key={s.num}
              className={`px-3 py-2 rounded border text-xs flex items-center gap-2 ${
                done
                  ? "bg-pine/10 border-pine text-pine font-bold"
                  : activeStep
                    ? "bg-sheet border-ultramarine text-ink font-bold"
                    : "bg-sheet border-line text-ink-muted"
              }`}
            >
              <span className="font-mono">{s.num}</span>
              <span>{s.label}</span>
            </li>
          );
        })}
      </ol>

      {lastUndo && (
        <div className="bg-sheet border border-pine rounded px-4 py-2.5 flex items-center justify-between gap-2 text-sm">
          <span>Applied fix: <strong>{lastUndo.label}</strong></span>
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex items-center gap-1 text-xs font-bold text-ultramarine hover:underline cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
        </div>
      )}

      {showPublish && active.roster && (
        <PublishGatePanel
          month={month}
          roster={active.roster}
          totalHardCount={active.hardViolations.length}
          publishReason={publishReason}
          setPublishReason={setPublishReason}
          publishError={publishError}
          publishing={publishing}
          onPublish={handlePublish}
          onClose={() => setShowPublish(false)}
        />
      )}

      <ChangeMessagesPanel
        title="Ready to send to the team"
        messages={changeMessages}
        onDismiss={() => setChangeMessages([])}
      />

      {genError && (
        <div className="bg-[#FDEBF1] border border-raspberry text-raspberry rounded px-3.5 py-2.5 text-sm">
          {genError}
        </div>
      )}

      {openBrandId && (
        <div className="bg-sheet border border-line rounded p-4">
          <BrandDetailView brandId={openBrandId} onClose={() => setOpenBrandId(null)} />
        </div>
      )}

      {showToday && (
        <div className="bg-sheet border border-line rounded p-4">
          <TodayView />
        </div>
      )}

      {/* Step 1-2: Pre-generation check */}
      {!active.roster && (
        <div className="bg-sheet border border-line rounded p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <h2 className="font-display font-bold text-base">Before you generate</h2>
            <span className="text-xs text-ink-muted">
              {criticalRisks.length} missing cover · {warningRisks.length} without backup
            </span>
          </div>
          {criticalRisks.length === 0 && warningRisks.length === 0 ? (
            <p className="text-sm text-ink-muted">Everything looks ready. Click <strong>Generate roster</strong> above to build {month}.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {[...criticalRisks, ...warningRisks].map((risk) => (
                <li key={risk.id} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                  <span>
                    <button
                      type="button"
                      onClick={() => { setOpenBrandId(risk.brand_id); setShowToday(false); }}
                      className="font-bold hover:text-ultramarine hover:underline cursor-pointer"
                    >
                      {risk.brand_name}
                    </button>{" "}
                    ({risk.process}) — {risk.reason}
                  </span>
                  <span className={`text-xs font-bold whitespace-nowrap ${risk.severity === "critical" ? "text-raspberry" : "text-ink-muted"}`}>
                    {risk.date ? formatShortDate(risk.date) : "Needs backup"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Step 3: Grouped Problems List */}
      {active.roster && (
        <ProblemsList
          mustFix={grouped.mustFix}
          worthChecking={grouped.worthChecking}
          applyingFix={applyingRescue}
          onApplyFix={handleApplyRescue}
        />
      )}

      {/* Coverage Lines (transit-map view, grouped by pod) */}
      {active.roster && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {!activePodId && (
              <select
                value={podFilter}
                onChange={(e) => setPodFilter(e.target.value)}
                className="h-8 px-2.5 bg-sheet border border-line rounded"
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
              className="h-8 px-2.5 bg-sheet border border-line rounded"
              aria-label="Filter by process"
            >
              <option value="all">All processes</option>
              {allProcesses.map((proc) => (
                <option key={proc} value={proc}>
                  {proc}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col xl:flex-row gap-4 items-start">
            <CoverageLines
              pods={data.pods}
              rows={ribbonRows}
              days={active.days}
              holidayMap={holidayMap}
              selected={selected}
              onSelect={setSelected}
              onOpenBrand={(brandId) => {
                setOpenBrandId(brandId);
                setShowToday(false);
              }}
            />

            <CoverageDetailDrawer
              data={data}
              month={month}
              selected={selected}
              holidayMap={holidayMap}
              hardViolations={active.hardViolations}
              rescueOptionsByGap={rescueOptionsByGap}
              applyingRescue={applyingRescue}
              onApplyRescue={handleApplyRescue}
              onClose={() => setSelected(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
