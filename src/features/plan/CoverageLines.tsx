"use client";

import React, { useMemo, useState } from "react";
import { formatShortDate, type RibbonDaySummary } from "@/lib/scheduler";
import type { Brand, Pod } from "@/lib/data/types";

export interface BrandRibbonRow {
  brand: Brand;
  cells: RibbonDaySummary[];
}

export function CoverageLines({
  pods,
  rows,
  days,
  holidayMap,
  selected,
  onSelect,
  onOpenBrand,
}: {
  pods: Pod[];
  rows: BrandRibbonRow[];
  days: string[];
  holidayMap: Map<string, string>;
  selected: { brandId: string; brandName: string; summary: RibbonDaySummary } | null;
  onSelect: (item: { brandId: string; brandName: string; summary: RibbonDaySummary }) => void;
  onOpenBrand: (brandId: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);

  const attentionRows = useMemo(
    () => rows.filter((r) => r.cells.some((c) => c.state === "gap" || c.state === "backup")),
    [rows]
  );

  // Default to only brands needing attention; fall back to all if none need attention
  const effectiveRows =
    showAll || attentionRows.length === 0 ? rows : attentionRows;

  const groupedByPod = useMemo(() => {
    const map = new Map<string, { pod: Pod; rows: BrandRibbonRow[] }>();
    for (const pod of pods) {
      map.set(pod.id, { pod, rows: [] });
    }
    for (const row of effectiveRows) {
      const bucket = map.get(row.brand.pod_id);
      if (bucket) bucket.rows.push(row);
    }
    return [...map.values()].filter((g) => g.rows.length > 0);
  }, [pods, effectiveRows]);

  return (
    <div className="flex-1 min-w-0 w-full bg-sheet border border-line rounded overflow-hidden">
      <div className="px-4 py-2 border-b border-line bg-mist/40 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 line-owner" />
            Owner
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 line-backup" />
            Backup
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-raspberry" />
            Gap
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="text-ultramarine font-bold hover:underline cursor-pointer"
        >
          {showAll
            ? `Show only attention (${attentionRows.length})`
            : `Show all ${rows.length}`}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-line">
              <th className="sticky left-0 z-10 bg-sheet text-left px-3 py-2 font-bold border-r border-line min-w-[165px]">
                Brand
              </th>
              {days.map((date) => {
                const isHol = holidayMap.has(date);
                return (
                  <th
                    key={date}
                    title={isHol ? `${date} (${holidayMap.get(date)})` : date}
                    className={`px-0.5 py-2 text-center font-mono font-normal min-w-[22px] ${
                      isHol ? "text-raspberry font-bold" : "text-ink-muted"
                    }`}
                  >
                    {Number(date.slice(8, 10))}
                  </th>
                );
              })}
              <th className="px-3 py-2 text-right font-mono font-normal text-ink-muted border-l border-line min-w-[56px]">
                Gaps
              </th>
            </tr>
          </thead>
          <tbody>
            {groupedByPod.map(({ pod, rows: podRows }) => (
              <React.Fragment key={pod.id}>
                <tr className="bg-mist/50 border-y border-line">
                  <td
                    colSpan={days.length + 2}
                    className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-muted"
                  >
                    {pod.name}
                  </td>
                </tr>
                {podRows.map(({ brand, cells }) => {
                  const rowGaps = cells.filter((c) => c.state === "gap").length;
                  return (
                    <tr key={brand.id} className="border-b border-line/70 last:border-b-0 hover:bg-mist/25">
                      <td className="sticky left-0 z-10 bg-sheet px-3 py-2 border-r border-line">
                        <button
                          type="button"
                          onClick={() => onOpenBrand(brand.id)}
                          className="font-medium text-sm text-ink hover:text-ultramarine hover:underline block truncate text-left cursor-pointer"
                        >
                          {brand.name}
                        </button>
                      </td>
                      {cells.map((cell) => {
                        const isSelected =
                          selected?.brandId === brand.id &&
                          selected?.summary.date === cell.date;
                        return (
                          <td key={cell.date} className="p-0">
                            <button
                              type="button"
                              onClick={() =>
                                onSelect({
                                  brandId: brand.id,
                                  brandName: brand.name,
                                  summary: cell,
                                })
                              }
                              aria-label={`${brand.name} ${formatShortDate(cell.date)} ${cell.state}`}
                              title={`${brand.name} · ${formatShortDate(cell.date)}: ${cell.state}`}
                              className={`relative w-full h-7 flex items-center justify-center cursor-pointer hover:bg-mist/60 ${
                                isSelected ? "bg-mist ring-1 ring-ink inset-0" : ""
                              }`}
                            >
                              {cell.state === "primary" && (
                                <span className="w-full line-owner" />
                              )}
                              {cell.state === "backup" && (
                                <span className="w-full line-backup" />
                              )}
                              {cell.state === "gap" && (
                                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-raspberry text-white text-[9px] font-bold leading-none pulse-gap">
                                  !
                                </span>
                              )}
                              {cell.state === "off" && (
                                <span className="w-full border-t border-line/60" />
                              )}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right font-mono border-l border-line">
                        {rowGaps > 0 ? (
                          <span className="text-raspberry font-bold">{rowGaps}</span>
                        ) : (
                          <span className="text-ink-muted">0</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
