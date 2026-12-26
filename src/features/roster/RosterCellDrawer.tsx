"use client";

import React from "react";
import { Lock, X } from "lucide-react";
import { formatShortDate, type Violation } from "@/lib/scheduler";
import type {
  Brand,
  BrandProcess,
  Duty,
  Employee,
  RosterDay,
  RosterDayStatus,
} from "@/lib/data/types";

export interface EditPreview {
  before: { hardCount: number; totalCount: number };
  after: { hardCount: number; totalCount: number };
  added: Violation[];
  resolved: Violation[];
  hasNewHardViolation: boolean;
}

export function RosterCellDrawer({
  selectedCell,
  employeeMap,
  brandMap,
  bpMap,
  allProcesses,
  editStatus,
  setEditStatus,
  editBpIds,
  setEditBpIds,
  editReason,
  setEditReason,
  editError,
  preview,
  setPreview,
  checking,
  saving,
  onRunEdit,
  onClose,
}: {
  selectedCell: {
    employeeId: string;
    date: string;
    rd: RosterDay | null;
    duties: Duty[];
  } | null;
  employeeMap: Map<string, Employee>;
  brandMap: Map<string, Brand>;
  bpMap: Map<string, BrandProcess>;
  allProcesses: BrandProcess[];
  editStatus: RosterDayStatus;
  setEditStatus: (s: RosterDayStatus) => void;
  editBpIds: string[];
  setEditBpIds: React.Dispatch<React.SetStateAction<string[]>>;
  editReason: string;
  setEditReason: (r: string) => void;
  editError: string | null;
  preview: EditPreview | null;
  setPreview: (p: EditPreview | null) => void;
  checking: boolean;
  saving: boolean;
  onRunEdit: (previewOnly: boolean) => void;
  onClose: () => void;
}) {
  if (!selectedCell) {
    return (
      <aside className="w-full xl:w-[360px] shrink-0 bg-sheet border border-line rounded p-4 space-y-2">
        <h2 className="font-display font-bold text-base">
          Cell details &amp; manual edit
        </h2>
        <p className="text-sm text-ink-muted">
          Click any day in the grid to see why it was scheduled that way, try an edit, and lock the day.
        </p>
      </aside>
    );
  }

  return (
    <aside className="w-full xl:w-[360px] shrink-0 bg-sheet border border-line rounded p-4 space-y-3">
      <div className="flex items-start justify-between gap-2 border-b border-line pb-2">
        <div>
          <h2 className="font-display font-bold text-base">
            {employeeMap.get(selectedCell.employeeId)?.name ??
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
          onClick={onClose}
          className="p-1 text-ink-muted hover:text-ink cursor-pointer"
          aria-label="Close cell drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2.5 rounded bg-mist/60 border border-line text-xs space-y-1">
        <div className="font-bold text-ink">Why this cell?</div>
        <div className="text-ink-muted">
          {selectedCell.rd?.reason || "Regular scheduled working day."}
        </div>
      </div>

      {selectedCell.duties.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase text-ink-muted">
            Current duties
          </div>
          <ul className="space-y-1 text-xs">
            {selectedCell.duties.map((d) => {
              const bp = bpMap.get(d.brand_process_id);
              const brand = bp ? brandMap.get(bp.brand_id) : null;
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
            {allProcesses.map((bp) => {
              const brand = brandMap.get(bp.brand_id);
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
            onClick={() => onRunEdit(true)}
            className="flex-1 h-8 rounded border border-ultramarine text-ultramarine text-xs font-bold hover:bg-ultramarine/5 cursor-pointer disabled:opacity-50"
          >
            {checking ? "Checking..." : "Check impact"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onRunEdit(false)}
            className="flex-1 h-8 rounded bg-ultramarine text-white text-xs font-bold hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save & lock"}
          </button>
        </div>

        {preview && (
          <div className="p-2.5 rounded border border-line bg-mist/40 text-xs space-y-2">
            <div className="flex justify-between font-bold">
              <span>Before: {preview.before.hardCount} problems</span>
              <span
                className={
                  preview.after.hardCount > preview.before.hardCount
                    ? "text-raspberry"
                    : preview.after.hardCount < preview.before.hardCount
                      ? "text-pine"
                      : "text-ink"
                }
              >
                After: {preview.after.hardCount} problems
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
                No change in problems or warnings.
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
