"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, Eye, History, Plus, XCircle } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import { useActiveRoster } from "@/components/useActiveRoster";
import {
  formatShortDate,
  type CellDiff,
  type ChangeMessage,
  type Violation,
} from "@/lib/scheduler";
import type { Leave } from "@/lib/types";

interface ImpactResult {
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

export default function LeavePage() {
  const {
    data,
    loading,
    error,
    actor,
    activePodId,
    month,
    refreshData,
    createRecord,
    updateRecord,
  } = useCoverLine();
  const active = useActiveRoster();

  const [selectedLeaveId, setSelectedLeaveId] = useState<string | null>(null);
  const [impact, setImpact] = useState<ImpactResult | null>(null);
  const [impactError, setImpactError] = useState<string | null>(null);
  const [loadingImpact, setLoadingImpact] = useState(false);
  const [applying, setApplying] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Quick new leave request form
  const [showAdd, setShowAdd] = useState(false);
  const [newEmpId, setNewEmpId] = useState("");
  const [newDate, setNewDate] = useState("2027-01-16");
  const [newType, setNewType] = useState<"planned" | "sick" | "comp_off">("planned");
  const [adding, setAdding] = useState(false);

  // Last applied change messages (shown after approving leave on a roster)
  const [postApplyMessages, setPostApplyMessages] = useState<ChangeMessage[]>([]);

  const empMap = useMemo(
    () => new Map((data?.employees ?? []).map((e) => [e.id, e])),
    [data]
  );

  const visibleEmployees = useMemo(
    () =>
      (data?.employees ?? []).filter(
        (e) => e.active && (!activePodId || e.pod_id === activePodId)
      ),
    [data, activePodId]
  );

  const visibleLeaves = useMemo(() => {
    const empIds = new Set(visibleEmployees.map((e) => e.id));
    const list = (data?.leaves ?? []).filter((l) => empIds.has(l.employee_id));
    return [...list].sort((a, b) => {
      const rank = { pending: 0, approved: 1, rejected: 2 };
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
  }, [data, visibleEmployees]);

  async function handlePreview(leave: Leave) {
    setSelectedLeaveId(leave.id);
    setImpact(null);
    setImpactError(null);
    setLoadingImpact(true);
    try {
      const res = await fetch("/api/leaves/impact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leave_id: leave.id,
          month,
          actor: actor.label,
          previewOnly: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to preview leave impact");
      setImpact(json.preview);
    } catch (err) {
      setImpactError(err instanceof Error ? err.message : "Failed to preview impact");
    } finally {
      setLoadingImpact(false);
    }
  }

  async function handleApprove(leave: Leave) {
    setApplying(true);
    setImpactError(null);
    try {
      if (active.roster) {
        const res = await fetch("/api/leaves/impact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            leave_id: leave.id,
            month,
            actor: actor.label,
            previewOnly: false,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Failed to approve leave");
        setPostApplyMessages(json.preview?.messages ?? []);
        setImpact(null);
        setSelectedLeaveId(null);
        await refreshData();
      } else {
        await updateRecord("leaves", leave.id, { ...leave, status: "approved" });
        setImpact(null);
        setSelectedLeaveId(null);
      }
    } catch (err) {
      setImpactError(err instanceof Error ? err.message : "Failed to approve leave");
    } finally {
      setApplying(false);
    }
  }

  async function handleReject(leave: Leave) {
    try {
      await updateRecord("leaves", leave.id, { ...leave, status: "rejected" });
      if (selectedLeaveId === leave.id) {
        setImpact(null);
        setSelectedLeaveId(null);
      }
    } catch (err) {
      setImpactError(err instanceof Error ? err.message : "Failed to reject leave");
    }
  }

  async function handleAddLeave(e: React.FormEvent) {
    e.preventDefault();
    const empId = newEmpId || visibleEmployees[0]?.id;
    if (!empId) return;
    setAdding(true);
    try {
      await createRecord("leaves", {
        employee_id: empId,
        date: newDate,
        type: newType,
        status: "pending",
      });
      setShowAdd(false);
    } catch (err) {
      setImpactError(err instanceof Error ? err.message : "Failed to add leave");
    } finally {
      setAdding(false);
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
        Loading leave requests...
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">
            Leave &amp; change handling
          </h1>
          <p className="text-sm text-ink-muted">
            Preview the exact coverage impact and minimal week diff before approving any leave request.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewEmpId(visibleEmployees[0]?.id ?? "");
            setShowAdd((v) => !v);
          }}
          className="h-9 px-3.5 rounded bg-ultramarine text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New leave request
        </button>
      </div>

      {!active.roster && (
        <div className="bg-sheet border border-marigold rounded px-4 py-3 text-sm">
          No roster generated for <strong>{month}</strong> yet.{" "}
          <Link href="/" className="text-ultramarine font-bold hover:underline">
            Generate on Coverage →
          </Link>{" "}
          to enable live impact previews and week recomputation.
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleAddLeave}
          className="bg-sheet border border-ultramarine rounded p-4 grid sm:grid-cols-4 gap-3 items-end"
        >
          <label className="text-sm space-y-1">
            <span className="font-bold">Employee</span>
            <select
              value={newEmpId || visibleEmployees[0]?.id || ""}
              onChange={(e) => setNewEmpId(e.target.value)}
              className="w-full h-9 border border-line rounded px-2 bg-sheet"
            >
              {visibleEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm space-y-1">
            <span className="font-bold">Date</span>
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full h-9 border border-line rounded px-2 bg-sheet"
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="font-bold">Type</span>
            <select
              value={newType}
              onChange={(e) =>
                setNewType(e.target.value as "planned" | "sick" | "comp_off")
              }
              className="w-full h-9 border border-line rounded px-2 bg-sheet"
            >
              <option value="planned">Planned</option>
              <option value="sick">Sick</option>
              <option value="comp_off">Comp-off</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={adding}
            className="h-9 px-4 rounded bg-ultramarine text-white text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {adding ? "Adding..." : "Submit request"}
          </button>
        </form>
      )}

      {impactError && (
        <div className="bg-[#FDEBF1] border border-raspberry text-raspberry rounded px-3.5 py-2.5 text-sm">
          {impactError}
        </div>
      )}

      {/* Copyable change messages after approval */}
      {postApplyMessages.length > 0 && (
        <div className="bg-sheet border border-pine rounded p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-pine">
              Leave approved — change messages ready to send
            </h2>
            <button
              type="button"
              onClick={() => setPostApplyMessages([])}
              className="text-xs text-ink-muted hover:text-ink cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {postApplyMessages.map((msg) => (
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

      <div className="flex flex-col xl:flex-row gap-4 items-start">
        {/* Leave Requests List */}
        <div className="flex-1 min-w-0 w-full bg-sheet border border-line rounded overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line bg-mist/60 text-left text-xs text-ink-muted">
                <th className="py-2.5 px-3 font-bold">Employee</th>
                <th className="py-2.5 px-3 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold">Type</th>
                <th className="py-2.5 px-3 font-bold">Status</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibleLeaves.map((leave) => {
                const emp = empMap.get(leave.employee_id);
                const selected = selectedLeaveId === leave.id;
                return (
                  <tr
                    key={leave.id}
                    className={selected ? "bg-ultramarine/5" : "hover:bg-mist/30"}
                  >
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {emp?.name ?? leave.employee_id}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {formatShortDate(leave.date)} ({leave.date})
                    </td>
                    <td className="py-2.5 px-3 capitalize">{leave.type.replace("_", " ")}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block text-xs px-2 py-0.5 rounded font-bold ${
                          leave.status === "approved"
                            ? "bg-pine/15 text-pine"
                            : leave.status === "pending"
                              ? "bg-marigold/30 text-ink"
                              : "bg-mist text-ink-muted"
                        }`}
                      >
                        {leave.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      {leave.status === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePreview(leave)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-ultramarine text-ultramarine text-xs font-bold hover:bg-ultramarine/5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview impact
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(leave)}
                            className="inline-flex items-center gap-1 h-7 px-2 rounded border border-line text-ink-muted text-xs hover:text-raspberry cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {visibleLeaves.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 px-3 text-center text-ink-muted">
                    No leave requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Right Impact Preview Panel */}
        <aside className="w-full xl:w-[380px] shrink-0 bg-sheet border border-line rounded p-4 space-y-3">
          <h2 className="font-display font-bold text-base">
            Leave impact preview
          </h2>

          {!selectedLeaveId && !loadingImpact && (
            <p className="text-sm text-ink-muted">
              Click <strong>Preview impact</strong> on a pending request to see which brands break, who can cover, and the minimal cell diff for that week before approving.
            </p>
          )}

          {loadingImpact && (
            <p className="text-sm text-ink-muted">
              Simulating week recomputation...
            </p>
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
                  <span>Before: {impact.before_hard_count} hard issues</span>
                  <span
                    className={
                      impact.after_hard_count > impact.before_hard_count
                        ? "text-raspberry"
                        : "text-pine"
                    }
                  >
                    After: {impact.after_hard_count} hard issues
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
                  Cell changes ({impact.diffs.length})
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
                const leaveObj = data.leaves.find((l) => l.id === impact.leave_id);
                if (!leaveObj) return null;
                return (
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() => handleApprove(leaveObj)}
                    className="w-full h-9 rounded bg-pine text-white text-sm font-bold hover:opacity-95 cursor-pointer disabled:opacity-50"
                  >
                    {applying
                      ? "Applying & recomputing..."
                      : "Approve leave & apply week diff"}
                  </button>
                );
              })()}
            </div>
          )}
        </aside>
      </div>

      {/* Change Log */}
      <div className="bg-sheet border border-line rounded overflow-hidden">
        <div className="px-4 py-2.5 border-b border-line bg-mist/60 flex items-center gap-2 text-xs font-bold text-ink-muted">
          <History className="w-3.5 h-3.5" />
          Change log ({data.change_log.length})
        </div>
        {data.change_log.length === 0 ? (
          <p className="p-4 text-sm text-ink-muted">
            No roster changes recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-line text-sm max-h-72 overflow-y-auto">
            {data.change_log.map((entry) => (
              <li key={entry.id} className="px-4 py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <div>
                  <div className="font-bold">{entry.what}</div>
                  <div className="text-xs text-ink-muted">
                    {entry.why} · by {entry.actor}
                  </div>
                </div>
                <span className="text-xs text-ink-muted whitespace-nowrap">
                  {new Date(entry.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
