"use client";

import React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import {
  formatShortDate,
  type RescueOption,
  type RibbonDaySummary,
  type Violation,
} from "@/lib/scheduler";
import type { CoverLineData } from "@/lib/data/types";

export function CoverageDetailDrawer({
  data,
  month,
  selected,
  holidayMap,
  hardViolations,
  rescueOptionsByGap,
  applyingRescue,
  onApplyRescue,
  onClose,
}: {
  data: CoverLineData;
  month: string;
  selected: {
    brandId: string;
    brandName: string;
    summary: RibbonDaySummary;
  } | null;
  holidayMap: Map<string, string>;
  hardViolations: Violation[];
  rescueOptionsByGap: Map<string, RescueOption[]>;
  applyingRescue: string | null;
  onApplyRescue: (opt: RescueOption) => void;
  onClose: () => void;
}) {
  if (!selected) {
    return (
      <aside className="w-full xl:w-[340px] shrink-0 bg-sheet border border-line rounded p-4 space-y-2">
        <h2 className="font-display font-bold text-base">Cell details &amp; fixes</h2>
        <p className="text-sm text-ink-muted">
          Click any break on a ribbon to open rescue options, or click any covered block to see who is on duty and why.
        </p>
        {hardViolations.length > 0 && (
          <div className="pt-2 border-t border-line space-y-1.5">
            <div className="text-xs font-bold uppercase text-raspberry">
              {hardViolations.length} problem{hardViolations.length === 1 ? "" : "s"} in {month}
            </div>
            <ul className="text-xs space-y-1.5 max-h-60 overflow-y-auto">
              {hardViolations.slice(0, 12).map((v) => (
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
      </aside>
    );
  }

  const hasCover = selected.summary.duties.some((d) => d.duty.is_cover);
  const brandObj = data.brands.find((b) => b.id === selected.brandId);
  const procNames = brandObj
    ? data.brand_processes
        .filter((bp) => bp.brand_id === brandObj.id)
        .map((bp) => bp.process)
        .join(", ")
    : "";

  return (
    <aside className="w-full xl:w-[340px] shrink-0 bg-sheet border border-line rounded p-4 space-y-3 shadow-soft animate-fade-up">
      <div className="flex items-start justify-between gap-2 border-b border-line pb-2">
        <div>
          <span className="font-display font-bold text-base">
            {selected.brandName}
          </span>
          <div className="text-xs text-ink-muted">
            {formatShortDate(selected.summary.date)}
            {holidayMap.has(selected.summary.date)
              ? ` · ${holidayMap.get(selected.summary.date)}`
              : ""}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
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
                          onClick={() => onApplyRescue(opt)}
                          className="h-7 px-2.5 rounded bg-ultramarine text-white font-bold hover:opacity-95 cursor-pointer disabled:opacity-50"
                        >
                          {applyingRescue === opt.id ? "Applying..." : "Apply fix"}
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

          {hasCover && brandObj && (
            <div className="p-2.5 rounded border border-marigold bg-marigold/15 text-xs space-y-1">
              <div className="font-bold text-ink">
                Handover card — {brandObj.name}
              </div>
              <div>
                <strong>Contact:</strong> {brandObj.client_contact || "Not set"}
              </div>
              <div>
                <strong>Processes:</strong> {procNames}
              </div>
              <div className="text-ink-muted">
                {brandObj.handover_notes || "No handover notes recorded."}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="pt-2 border-t border-line flex items-center justify-end text-xs">
        <Link
          href="/roster"
          className="text-ink-muted hover:text-ink hover:underline"
        >
          Edit in roster →
        </Link>
      </div>
    </aside>
  );
}
