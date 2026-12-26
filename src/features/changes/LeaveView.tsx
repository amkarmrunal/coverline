"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, History, Plus, XCircle } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import { useActiveRoster } from "@/components/useActiveRoster";
import { formatShortDate, type ChangeMessage } from "@/lib/scheduler";
import type { Leave } from "@/lib/data/types";
import { ChangeMessagesPanel } from "./ChangeMessagesPanel";
import { LeaveImpactPanel, type ImpactResult } from "./LeaveImpactPanel";

function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? "")
    .join("");
}

export function LeaveView() {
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

  const [showAdd, setShowAdd] = useState(false);
  const [newEmpId, setNewEmpId] = useState("");
  const [newDate, setNewDate] = useState("2027-01-16");
  const [newType, setNewType] = useState<"planned" | "sick" | "comp_off">("planned");
  const [adding, setAdding] = useState(false);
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

  if (loading && !data) {
    return (
      <div className="bg-sheet border border-line rounded-xl p-6 text-sm text-ink-muted">
        Loading leave requests...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-sheet border border-raspberry rounded-xl p-6 text-sm text-raspberry">
        {error ?? "Unable to load data."}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">
          Preview how a leave request affects that week before approving it.
        </p>

        <button
          type="button"
          onClick={() => {
            setNewEmpId(visibleEmployees[0]?.id ?? "");
            setShowAdd((v) => !v);
          }}
          className="h-9 px-4 rounded-full bg-ultramarine text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shadow-soft transition-transform hover:-translate-y-0.5"
        >
          <Plus className="w-4 h-4" />
          New leave request
        </button>
      </div>

      {!active.roster && (
        <div className="bg-sheet border border-marigold rounded-xl px-4 py-3 text-sm shadow-soft">
          No roster for <strong>{month}</strong> yet.{" "}
          <Link href="/" className="text-ultramarine font-semibold hover:underline">
            Generate on Plan →
          </Link>{" "}
          before previewing leave impact.
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleAddLeave}
          className="bg-sheet border border-ultramarine/50 rounded-xl p-4 grid sm:grid-cols-4 gap-3 items-end shadow-soft animate-fade-up"
        >
          <label className="text-sm space-y-1">
            <span className="font-semibold">Employee</span>
            <select
              value={newEmpId || visibleEmployees[0]?.id || ""}
              onChange={(e) => setNewEmpId(e.target.value)}
              className="w-full h-9 border border-line rounded-lg px-2.5 bg-sheet"
            >
              {visibleEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm space-y-1">
            <span className="font-semibold">Date</span>
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full h-9 border border-line rounded-lg px-2.5 bg-sheet"
            />
          </label>
          <label className="text-sm space-y-1">
            <span className="font-semibold">Type</span>
            <select
              value={newType}
              onChange={(e) =>
                setNewType(e.target.value as "planned" | "sick" | "comp_off")
              }
              className="w-full h-9 border border-line rounded-lg px-2.5 bg-sheet"
            >
              <option value="planned">Planned</option>
              <option value="sick">Sick</option>
              <option value="comp_off">Comp-off</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={adding}
            className="h-9 px-4 rounded-full bg-ultramarine text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {adding ? "Adding..." : "Submit request"}
          </button>
        </form>
      )}

      {impactError && (
        <div className="bg-[#FBEAEA] border border-raspberry text-raspberry rounded-xl px-4 py-2.5 text-sm">
          {impactError}
        </div>
      )}

      <ChangeMessagesPanel
        title="Leave approved — change messages ready to send"
        messages={postApplyMessages}
        onDismiss={() => setPostApplyMessages([])}
      />

      <div className="flex flex-col xl:flex-row gap-5 items-start">
        {/* Card-based leave stream */}
        <div className="flex-1 min-w-0 w-full space-y-2.5">
          {visibleLeaves.map((leave) => {
            const emp = empMap.get(leave.employee_id);
            const selected = selectedLeaveId === leave.id;
            const empName = emp?.name ?? leave.employee_id;
            return (
              <div
                key={leave.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 shadow-soft ${
                  selected
                    ? "bg-sheet border-ultramarine ring-1 ring-ultramarine/30"
                    : "bg-sheet border-line hover:border-ink/25 hover:-translate-y-0.5"
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-mist border border-line flex items-center justify-center font-display font-bold text-sm text-ink shrink-0">
                    {initials(empName)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-ink">
                        {empName}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          leave.status === "approved"
                            ? "bg-pine/15 text-pine"
                            : leave.status === "pending"
                              ? "bg-marigold/25 text-ink"
                              : "bg-mist text-ink-muted"
                        }`}
                      >
                        {leave.status}
                      </span>
                    </div>
                    <div className="text-xs text-ink-muted mt-0.5 flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-medium text-ink">
                        {formatShortDate(leave.date)}
                      </span>
                      <span>·</span>
                      <span className="capitalize">{leave.type.replace("_", " ")} leave</span>
                    </div>
                  </div>
                </div>

                {leave.status === "pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreview(leave)}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-ultramarine/10 text-ultramarine text-xs font-semibold hover:bg-ultramarine/20 cursor-pointer transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview impact
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(leave)}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-line text-ink-muted text-xs hover:text-raspberry hover:border-raspberry/50 cursor-pointer transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {visibleLeaves.length === 0 && (
            <div className="bg-sheet border border-line rounded-xl p-8 text-center text-sm text-ink-muted">
              No leave requests yet.
            </div>
          )}
        </div>

        <LeaveImpactPanel
          selectedLeaveId={selectedLeaveId}
          loadingImpact={loadingImpact}
          impact={impact}
          leaves={data.leaves}
          applying={applying}
          onApprove={handleApprove}
        />
      </div>

      {/* Editorial timeline for Change Log */}
      <div className="bg-sheet border border-line rounded-xl p-5 shadow-soft space-y-3">
        <div className="flex items-center gap-2 text-sm font-display font-semibold text-ink">
          <History className="w-4 h-4 text-ink-muted" />
          Activity timeline ({data.change_log.length})
        </div>
        {data.change_log.length === 0 ? (
          <p className="text-sm text-ink-muted">No roster changes recorded yet.</p>
        ) : (
          <ol className="relative border-l border-line ml-2 pl-5 space-y-4 max-h-80 overflow-y-auto">
            {data.change_log.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full bg-ultramarine border-2 border-sheet" />
                <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5">
                  <span className="text-sm font-semibold text-ink">{entry.what}</span>
                  <span className="text-[11px] font-mono text-ink-muted whitespace-nowrap">
                    {new Date(entry.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="text-xs text-ink-muted mt-0.5">
                  {entry.why} · by {entry.actor}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
