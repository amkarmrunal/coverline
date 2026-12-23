"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import { useActiveRoster } from "@/components/useActiveRoster";
import {
  computeBrandRibbon,
  formatShortDate,
} from "@/lib/scheduler";
import {
  CALENDAR_PRESETS,
  WEEKDAY_LABELS,
  detectCalendarPreset,
} from "@/lib/types";

export default function BrandDetailPage() {
  const params = useParams<{ id: string }>();
  const brandId = params.id;
  const { data, loading, error, month } = useCoverLine();
  const active = useActiveRoster();

  const brand = useMemo(
    () => data?.brands.find((b) => b.id === brandId) ?? null,
    [data, brandId]
  );

  const processes = useMemo(
    () => data?.brand_processes.filter((bp) => bp.brand_id === brandId) ?? [],
    [data, brandId]
  );

  const empMap = useMemo(
    () => new Map((data?.employees ?? []).map((e) => [e.id, e])),
    [data]
  );

  const pod = useMemo(
    () => data?.pods.find((p) => p.id === brand?.pod_id) ?? null,
    [data, brand]
  );

  const ribbon = useMemo(() => {
    if (!data || !brand || !active.roster) return [];
    return computeBrandRibbon(
      brand.id,
      active.days,
      data,
      active.rosterDays,
      active.duties,
      active.violations,
      month
    );
  }, [data, brand, active, month]);

  if (loading && !data) {
    return (
      <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
        Loading brand...
      </div>
    );
  }

  if (error || !brand || !data) {
    return (
      <div className="bg-sheet border border-line rounded p-6 space-y-3">
        <p className="text-sm text-raspberry">Brand not found.</p>
        <Link href="/" className="text-sm text-ultramarine font-bold hover:underline">
          ← Back to Coverage
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/"
          className="text-xs text-ink-muted hover:text-ultramarine inline-flex items-center gap-1 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Coverage
        </Link>
        <h1 className="text-2xl font-display font-bold tracking-tight">
          {brand.name}
        </h1>
        <p className="text-sm text-ink-muted">
          Pod: <strong>{pod?.name ?? brand.pod_id}</strong> · Contact:{" "}
          <strong>{brand.client_contact || "Not set"}</strong>
        </p>
      </div>

      {/* Handover card */}
      <div className="bg-sheet border border-line rounded p-4 space-y-1">
        <h2 className="font-display font-bold text-base">Handover notes</h2>
        <p className="text-sm text-ink-muted">
          {brand.handover_notes || "No handover notes added yet. Edit in Setup."}
        </p>
      </div>

      {/* Processes & Team */}
      <div className="bg-sheet border border-line rounded overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-line bg-mist/60 text-left text-xs text-ink-muted">
              <th className="py-2.5 px-3 font-bold">Process</th>
              <th className="py-2.5 px-3 font-bold">Calendar</th>
              <th className="py-2.5 px-3 font-bold">Window</th>
              <th className="py-2.5 px-3 font-bold">Min staff / Hours</th>
              <th className="py-2.5 px-3 font-bold">Primary</th>
              <th className="py-2.5 px-3 font-bold">Backup</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {processes.map((bp) => {
              const presetKey = detectCalendarPreset(
                bp.working_weekdays,
                bp.works_public_holidays
              );
              const presetLabel =
                CALENDAR_PRESETS.find((p) => p.key === presetKey)?.label ??
                bp.working_weekdays.map((d) => WEEKDAY_LABELS[d]).join(", ");

              const asgs = data.assignments.filter(
                (a) => a.brand_process_id === bp.id
              );
              const primaries = asgs
                .filter((a) => a.role === "primary")
                .map((a) => empMap.get(a.employee_id)?.name ?? a.employee_id);
              const backups = asgs
                .filter((a) => a.role === "backup")
                .map((a) => empMap.get(a.employee_id)?.name ?? a.employee_id);

              return (
                <tr key={bp.id}>
                  <td className="py-2.5 px-3 font-bold">{bp.process}</td>
                  <td className="py-2.5 px-3">{presetLabel}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {bp.window_start}–{bp.window_end}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {bp.min_staff} · {bp.effort_hours_per_person}h
                  </td>
                  <td className="py-2.5 px-3">{primaries.join(", ") || "None"}</td>
                  <td className="py-2.5 px-3">
                    {backups.length > 0 ? (
                      backups.join(", ")
                    ) : (
                      <span className="text-raspberry font-bold">None</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Daily Coverage */}
      <div className="bg-sheet border border-line rounded p-4 space-y-3">
        <h2 className="font-display font-bold text-base">
          Daily coverage — {month}
        </h2>
        {!active.roster ? (
          <p className="text-sm text-ink-muted">
            Generate the {month} roster on{" "}
            <Link href="/" className="text-ultramarine font-bold hover:underline">
              Coverage
            </Link>{" "}
            to inspect daily coverage.
          </p>
        ) : (
          <div className="grid grid-cols-7 sm:grid-cols-11 md:grid-cols-16 gap-1.5">
            {ribbon.map((cell) => {
              const cls =
                cell.state === "primary"
                  ? "bg-ultramarine text-white"
                  : cell.state === "backup"
                    ? "pattern-backup text-ink"
                    : cell.state === "gap"
                      ? "pattern-gap text-raspberry font-bold"
                      : "bg-mist text-ink-muted";
              return (
                <div
                  key={cell.date}
                  title={`${formatShortDate(cell.date)}: ${cell.state}`}
                  className={`rounded p-1.5 text-center text-xs ${cls}`}
                >
                  <div>{Number(cell.date.slice(8, 10))}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
