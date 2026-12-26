"use client";

import React from "react";
import {
  formatShortDate,
  type CellDiff,
  type ChangeMessage,
  type Violation,
} from "@/lib/scheduler";
import type { Leave } from "@/lib/data/types";

export interface ImpactResult {
  leave_id: string;
  employee_name: string;
  date: string;
  affected_week_monday: string;
  diffs: CellDiff[];
  before_hard_count: number;
  after_hard_count: number;
  new_violations: Violation[];
  resolved_violations: Violation[];
  covered_by_backup: string[];
  messages: ChangeMessage[];
}

export function LeaveImpactPanel({
  selectedLeaveId,
  loadingImpact,
  impact,
  leaves,
  applying,
  onApprove,
}: {
  selectedLeaveId: string | null;
  loadingImpact: boolean;
  impact: ImpactResult | null;
  leaves: Leave[];
  applying: boolean;
  onApprove: (leave: Leave) => void;
}) {
  return (
    <aside className="w-full xl:w-[380px] shrink-0 bg-sheet border border-line rounded p-4 space-y-3">
      <h2 className="font-display font-bold text-base">Leave impact preview</h2>

      {!selectedLeaveId && !loadingImpact && (
        <p className="text-sm text-ink-muted">
          Click <strong>Preview impact</strong> on a pending request to see which brands break, who can cover, and the minimal cell diff for that week before approving.
        </p>
      )}

      {loadingImpact && (
        <p className="text-sm text-ink-muted">Simulating week recomputation...</p>
      )}

      {impact && (
        <div className="space-y-3 text-xs">
          <div className="p-2.5 rounded bg-mist/60 border border-line space-y-1">
            <div className="font-bold text-sm">
              {impact.employee_name} — {formatShortDate(impact.date)}
            </div>
            <div className="text-ink-muted">
              Only recomputes the week of {formatShortDate(impact.affected_week_monday)}.
            </div>
            <div className="flex gap-4 pt-1 font-bold">
              <span>Before: {impact.before_hard_count} problems</span>
              <span
                className={
                  impact.after_hard_count > impact.before_hard_count
                    ? "text-raspberry"
                    : "text-pine"
                }
              >
                After: {impact.after_hard_count} problems
              </span>
            </div>
          </div>

          {impact.covered_by_backup.length > 0 && (
            <div className="space-y-1">
              <div className="font-bold text-pine">Backup cover assigned</div>
              <ul className="space-y-1">
                {impact.covered_by_backup.map((line) => (
                  <li
                    key={line}
                    className="p-2 rounded bg-marigold/20 border border-marigold text-ink"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {impact.new_violations.length > 0 && (
            <div className="space-y-1">
              <div className="font-bold text-raspberry">
                New issues ({impact.new_violations.length})
              </div>
              <ul className="space-y-1">
                {impact.new_violations.map((v) => (
                  <li
                    key={v.id}
                    className="p-2 rounded bg-[#FDEBF1] border border-raspberry/50 text-ink"
                  >
                    {v.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-1">
            <div className="font-bold text-ink-muted uppercase">
              Schedule changes ({impact.diffs.length})
            </div>
            <ul className="max-h-48 overflow-y-auto space-y-1 border border-line rounded p-2">
              {impact.diffs.map((d) => (
                <li
                  key={`${d.employee_id}-${d.date}`}
                  className="pb-1 border-b border-line last:border-b-0 last:pb-0"
                >
                  <span className="font-bold">
                    {d.employee_name} ({formatShortDate(d.date)}):
                  </span>{" "}
                  {d.before_status !== d.after_status && (
                    <span>
                      {d.before_status.replace("_", " ")} →{" "}
                      {d.after_status.replace("_", " ")}
                      {". "}
                    </span>
                  )}
                  {d.added_duties.length > 0 && (
                    <span className="text-pine">+{d.added_duties.join(", ")} </span>
                  )}
                  {d.removed_duties.length > 0 && (
                    <span className="text-raspberry">
                      -{d.removed_duties.join(", ")}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {(() => {
            const leaveObj = leaves.find((l) => l.id === impact.leave_id);
            if (!leaveObj) return null;
            return (
              <button
                type="button"
                disabled={applying}
                onClick={() => onApprove(leaveObj)}
                className="w-full h-9 rounded bg-pine text-white text-sm font-bold hover:opacity-95 cursor-pointer disabled:opacity-50"
              >
                {applying ? "Applying..." : "Approve leave & update week"}
              </button>
            );
          })()}
        </div>
      )}
    </aside>
  );
}
