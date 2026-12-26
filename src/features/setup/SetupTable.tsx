"use client";
import React from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  CALENDAR_PRESETS,
  DEFAULT_SKILLS,
  WEEKDAY_LABELS,
  detectCalendarPreset,
  type Assignment,
  type Brand,
  type BrandProcess,
  type CoverageOverride,
  type CoverLineData,
  type Employee,
  type Holiday,
  type Leave,
  type Pod,
  type Unavailability,
  type Weekday,
} from "@/lib/data/types";

const ALL_WEEKDAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export function SetupTable(props: {
  tab: string;
  data: CoverLineData | null;
  maps: { pods: Map<string, Pod>; emps: Map<string, Employee>; brands: Map<string, Brand>; procs: Map<string, BrandProcess> };
  filteredBrands: Brand[];
  filteredProcesses: BrandProcess[];
  filteredAssignments: Assignment[];
  filteredEmployees: Employee[];
  filteredPods: Pod[];
  filteredOverrides: CoverageOverride[];
  filteredLeaves: Leave[];
  filteredUnavail: Unavailability[];
  formatCalendar: (bp: BrandProcess) => string;
  procLabel: (bpId: string) => string;
  editPod: (p: Pod) => void;
  editEmployee: (e: Employee) => void;
  editBrand: (b: Brand) => void;
  editProcess: (bp: BrandProcess) => void;
  editOverride: (o: CoverageOverride) => void;
  editAssignment: (a: Assignment) => void;
  editHoliday: (h: Holiday) => void;
  editLeave: (l: Leave) => void;
  editUnavail: (u: Unavailability) => void;
  handleDelete: (entity: "pods" | "employees" | "brands" | "brand_processes" | "coverage_overrides" | "assignments" | "holidays" | "leaves" | "unavailability", id: string, label: string) => void;
}) {
  const { tab, data, maps, filteredBrands, filteredProcesses, filteredAssignments, filteredEmployees, filteredPods, filteredOverrides, filteredLeaves, filteredUnavail, formatCalendar, procLabel, editPod, editEmployee, editBrand, editProcess, editOverride, editAssignment, editHoliday, editLeave, editUnavail, handleDelete } = props;
  return (
    <div className="bg-sheet border border-line rounded-b overflow-x-auto">
        {tab === "brands" && (
          <div className="p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-mist/30">
            {filteredBrands.map((b) => {
              const procs = (data?.brand_processes ?? []).filter(
                (bp) => bp.brand_id === b.id
              );
              const podName = maps.pods.get(b.pod_id)?.name ?? b.pod_id;
              return (
                <div
                  key={b.id}
                  className="bg-sheet border border-line rounded-xl p-4 space-y-2.5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/25 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-semibold text-base text-ink leading-tight">
                          {b.name}
                        </h3>
                        <span className="inline-block mt-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-mist text-ink-muted">
                          {podName}
                        </span>
                      </div>
                      <div className="flex items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => editBrand(b)}
                          className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                          aria-label={`Edit ${b.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete("brands", b.id, b.name)}
                          className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                          aria-label={`Delete ${b.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {procs.length > 0 ? (
                        procs.map((p) => (
                          <span
                            key={p.id}
                            className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-ultramarine/10 text-ultramarine"
                          >
                            {p.process}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-ink-muted">No processes yet</span>
                      )}
                    </div>

                    {b.handover_notes && (
                      <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed">
                        {b.handover_notes}
                      </p>
                    )}
                  </div>

                  {b.client_contact && (
                    <div className="pt-2 border-t border-line/70 text-[11px] font-mono text-ink-muted truncate">
                      {b.client_contact}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === "processes" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Brand</th>
                <th className="py-2.5 px-3 font-bold">Process</th>
                <th className="py-2.5 px-3 font-bold">Calendar</th>
                <th className="py-2.5 px-3 font-bold">Window</th>
                <th className="py-2.5 px-3 font-bold">Min staff</th>
                <th className="py-2.5 px-3 font-bold">Hours</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProcesses.map((bp) => {
                const brandName = maps.brands.get(bp.brand_id)?.name ?? bp.brand_id;
                return (
                  <tr key={bp.id} className="border-b border-line hover:bg-mist/30">
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">{brandName}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{bp.process}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{formatCalendar(bp)}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {bp.window_start}–{bp.window_end}
                    </td>
                    <td className="py-2.5 px-3">{bp.min_staff}</td>
                    <td className="py-2.5 px-3">{bp.effort_hours_per_person}h</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => editProcess(bp)}
                        className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                        aria-label={`Edit ${brandName} ${bp.process}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDelete("brand_processes", bp.id, `${brandName} ${bp.process}`)
                        }
                        className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                        aria-label={`Delete ${brandName} ${bp.process}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === "assignments" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Employee</th>
                <th className="py-2.5 px-3 font-bold">Brand process</th>
                <th className="py-2.5 px-3 font-bold">Role</th>
                <th className="py-2.5 px-3 font-bold">Priority</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAssignments.map((a) => {
                const empName = maps.emps.get(a.employee_id)?.name ?? a.employee_id;
                const pLabel = procLabel(a.brand_process_id);
                return (
                  <tr key={a.id} className="border-b border-line hover:bg-mist/30">
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">{empName}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{pLabel}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block text-xs px-2 py-0.5 rounded font-bold ${
                          a.role === "primary"
                            ? "bg-ultramarine/10 text-ultramarine"
                            : "bg-marigold/25 text-ink"
                        }`}
                      >
                        {a.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">{a.priority}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => editAssignment(a)}
                        className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                        aria-label={`Edit assignment ${empName}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDelete("assignments", a.id, `${empName} → ${pLabel}`)
                        }
                        className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                        aria-label={`Delete assignment ${empName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === "employees" && (
          <div className="p-4 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 bg-mist/30">
            {filteredEmployees.map((emp) => {
              const podName = maps.pods.get(emp.pod_id)?.name ?? emp.pod_id;
              const init = emp.name
                .split(" ")
                .slice(0, 2)
                .map((n) => n[0]?.toUpperCase() ?? "")
                .join("");
              return (
                <div
                  key={emp.id}
                  className="bg-sheet border border-line rounded-xl p-4 space-y-2.5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/25"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-mist border border-line flex items-center justify-center font-display font-bold text-xs text-ink shrink-0">
                        {init}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-ink truncate">
                          {emp.name}
                          {!emp.active && (
                            <span className="ml-1 text-[10px] text-ink-muted">(inactive)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-ink-muted">
                          {podName} · <span className="font-mono">{emp.shift_start}–{emp.shift_end}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => editEmployee(emp)}
                        className="p-1 text-ink-muted hover:text-ultramarine cursor-pointer"
                        aria-label={`Edit ${emp.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete("employees", emp.id, emp.name)}
                        className="p-1 text-ink-muted hover:text-raspberry cursor-pointer"
                        aria-label={`Delete ${emp.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {emp.skills.map((skill) => (
                      <span
                        key={skill}
                        className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-mist text-ink"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-line/70 flex justify-between text-[11px] text-ink-muted">
                    <span className="font-mono">
                      {emp.daily_capacity_hours}h · {emp.offs_per_week} off/wk
                    </span>
                    <span>
                      Pref: {emp.preferred_off_days.map((d) => WEEKDAY_LABELS[d]).join(", ") || "—"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "pods" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Pod</th>
                <th className="py-2.5 px-3 font-bold">Lead</th>
                <th className="py-2.5 px-3 font-bold">Employees</th>
                <th className="py-2.5 px-3 font-bold">Brands</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPods.map((pod) => {
                const leadName = pod.lead_id
                  ? maps.emps.get(pod.lead_id)?.name ?? pod.lead_id
                  : "Unassigned";
                const empCount = (data?.employees ?? []).filter(
                  (e) => e.pod_id === pod.id
                ).length;
                const brandCount = (data?.brands ?? []).filter(
                  (b) => b.pod_id === pod.id
                ).length;
                return (
                  <tr key={pod.id} className="border-b border-line hover:bg-mist/30">
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">{pod.name}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{leadName}</td>
                    <td className="py-2.5 px-3">{empCount}</td>
                    <td className="py-2.5 px-3">{brandCount}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => editPod(pod)}
                        className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                        aria-label={`Edit ${pod.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete("pods", pod.id, pod.name)}
                        className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                        aria-label={`Delete ${pod.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === "overrides" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Brand process</th>
                <th className="py-2.5 px-3 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold">Min staff override</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOverrides.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-3 text-center text-ink-muted">
                    No coverage overrides yet. Use &ldquo;Add override&rdquo; for promo days or reduced staffing.
                  </td>
                </tr>
              ) : (
                filteredOverrides.map((o) => (
                  <tr key={o.id} className="border-b border-line hover:bg-mist/30">
                    <td className="py-2.5 px-3 font-bold">{procLabel(o.brand_process_id)}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{o.date}</td>
                    <td className="py-2.5 px-3">{o.min_staff}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => editOverride(o)}
                        className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDelete(
                            "coverage_overrides",
                            o.id,
                            `${procLabel(o.brand_process_id)} on ${o.date}`
                          )
                        }
                        className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {tab === "holidays" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold">Holiday</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data?.holidays ?? []).map((h) => (
                <tr key={h.id} className="border-b border-line hover:bg-mist/30">
                  <td className="py-2.5 px-3 font-bold whitespace-nowrap">{h.date}</td>
                  <td className="py-2.5 px-3">{h.name}</td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => editHoliday(h)}
                      className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete("holidays", h.id, h.name)}
                      className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === "leaves" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Employee</th>
                <th className="py-2.5 px-3 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold">Type</th>
                <th className="py-2.5 px-3 font-bold">Status</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeaves.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-3 text-center text-ink-muted">
                    No leave records in this view.
                  </td>
                </tr>
              ) : (
                filteredLeaves.map((l) => {
                  const empName = maps.emps.get(l.employee_id)?.name ?? l.employee_id;
                  return (
                    <tr key={l.id} className="border-b border-line hover:bg-mist/30">
                      <td className="py-2.5 px-3 font-bold whitespace-nowrap">{empName}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{l.date}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{l.type}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block text-xs px-2 py-0.5 rounded font-bold ${
                            l.status === "approved"
                              ? "bg-pine/15 text-pine"
                              : l.status === "pending"
                                ? "bg-marigold/25 text-ink"
                                : "bg-mist text-ink-muted"
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => editLeave(l)}
                          className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDelete("leaves", l.id, `${empName} leave on ${l.date}`)
                          }
                          className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}

        {tab === "unavailability" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Employee</th>
                <th className="py-2.5 px-3 font-bold">When</th>
                <th className="py-2.5 px-3 font-bold">Note</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUnavail.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-3 text-center text-ink-muted">
                    No unavailability records in this view.
                  </td>
                </tr>
              ) : (
                filteredUnavail.map((u) => {
                  const empName = maps.emps.get(u.employee_id)?.name ?? u.employee_id;
                  return (
                    <tr key={u.id} className="border-b border-line hover:bg-mist/30">
                      <td className="py-2.5 px-3 font-bold whitespace-nowrap">{empName}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {u.weekday !== null
                          ? `Every ${WEEKDAY_LABELS[u.weekday]}`
                          : u.date}
                      </td>
                      <td className="py-2.5 px-3 text-ink-muted">{u.note || "—"}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => editUnavail(u)}
                          className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDelete("unavailability", u.id, `${empName} unavailability`)
                          }
                          className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
    </div>
  );
}
