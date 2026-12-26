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

export function SetupFormFields(props: {
  tab: string;
  data: CoverLineData | null;
  podForm: { name: string; lead_id: string };
  setPodForm: React.Dispatch<React.SetStateAction<{ name: string; lead_id: string }>>;
  empForm: { name: string; pod_id: string; skillsText: string; shift_start: string; shift_end: string; daily_capacity_hours: string; offs_per_week: string; preferred_off_days: Weekday[]; active: boolean };
  setEmpForm: React.Dispatch<React.SetStateAction<{ name: string; pod_id: string; skillsText: string; shift_start: string; shift_end: string; daily_capacity_hours: string; offs_per_week: string; preferred_off_days: Weekday[]; active: boolean }>>;
  brandForm: { name: string; pod_id: string; client_contact: string; handover_notes: string };
  setBrandForm: React.Dispatch<React.SetStateAction<{ name: string; pod_id: string; client_contact: string; handover_notes: string }>>;
  procForm: { brand_id: string; process: string; preset: string; working_weekdays: Weekday[]; works_public_holidays: boolean; window_start: string; window_end: string; min_staff: string; effort_hours_per_person: string };
  setProcForm: React.Dispatch<React.SetStateAction<{ brand_id: string; process: string; preset: string; working_weekdays: Weekday[]; works_public_holidays: boolean; window_start: string; window_end: string; min_staff: string; effort_hours_per_person: string }>>;
  overrideForm: { brand_process_id: string; date: string; min_staff: string };
  setOverrideForm: React.Dispatch<React.SetStateAction<{ brand_process_id: string; date: string; min_staff: string }>>;
  asgForm: { employee_id: string; brand_process_id: string; role: "primary" | "backup"; priority: string };
  setAsgForm: React.Dispatch<React.SetStateAction<{ employee_id: string; brand_process_id: string; role: "primary" | "backup"; priority: string }>>;
  holidayForm: { date: string; name: string };
  setHolidayForm: React.Dispatch<React.SetStateAction<{ date: string; name: string }>>;
  leaveForm: { employee_id: string; date: string; type: "planned" | "sick" | "comp_off"; status: "pending" | "approved" | "rejected" };
  setLeaveForm: React.Dispatch<React.SetStateAction<{ employee_id: string; date: string; type: "planned" | "sick" | "comp_off"; status: "pending" | "approved" | "rejected" }>>;
  unavailForm: { employee_id: string; mode: "weekday" | "date"; weekday: string; date: string; note: string };
  setUnavailForm: React.Dispatch<React.SetStateAction<{ employee_id: string; mode: "weekday" | "date"; weekday: string; date: string; note: string }>>;
  procLabel: (bpId: string) => string;
}) {
  const { tab, data, podForm, setPodForm, empForm, setEmpForm, brandForm, setBrandForm, procForm, setProcForm, overrideForm, setOverrideForm, asgForm, setAsgForm, holidayForm, setHolidayForm, leaveForm, setLeaveForm, unavailForm, setUnavailForm, procLabel } = props;
  return (
    <>
          {tab === "pods" && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Pod name</span>
                <input
                  required
                  value={podForm.name}
                  onChange={(e) => setPodForm({ ...podForm, name: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Pod lead</span>
                <select
                  value={podForm.lead_id}
                  onChange={(e) => setPodForm({ ...podForm, lead_id: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  <option value="">No lead assigned</option>
                  {(data?.employees ?? []).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {tab === "employees" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Name</span>
                <input
                  required
                  value={empForm.name}
                  onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Pod</span>
                <select
                  required
                  value={empForm.pod_id}
                  onChange={(e) => setEmpForm({ ...empForm, pod_id: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.pods ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Skills (comma-separated)</span>
                <input
                  value={empForm.skillsText}
                  onChange={(e) => setEmpForm({ ...empForm, skillsText: e.target.value })}
                  placeholder="CS, ACC, Retention, NDR, Tamil CS"
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Shift start</span>
                <input
                  required
                  type="time"
                  value={empForm.shift_start}
                  onChange={(e) => setEmpForm({ ...empForm, shift_start: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Shift end</span>
                <input
                  required
                  type="time"
                  value={empForm.shift_end}
                  onChange={(e) => setEmpForm({ ...empForm, shift_end: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Daily capacity (hours)</span>
                <input
                  required
                  type="number"
                  step="0.5"
                  min="1"
                  max="16"
                  value={empForm.daily_capacity_hours}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, daily_capacity_hours: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Offs per week</span>
                <input
                  required
                  type="number"
                  min="0"
                  max="6"
                  value={empForm.offs_per_week}
                  onChange={(e) => setEmpForm({ ...empForm, offs_per_week: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <div className="text-sm space-y-1 sm:col-span-2">
                <span className="font-bold block">Preferred off days</span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_WEEKDAYS.map((day) => {
                    const checked = empForm.preferred_off_days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          setEmpForm({
                            ...empForm,
                            preferred_off_days: checked
                              ? empForm.preferred_off_days.filter((d) => d !== day)
                              : [...empForm.preferred_off_days, day].sort((a, b) => a - b),
                          })
                        }
                        className={`px-2.5 py-1 rounded border text-xs cursor-pointer ${
                          checked
                            ? "bg-ink text-white border-ink"
                            : "bg-sheet text-ink border-line"
                        }`}
                      >
                        {WEEKDAY_LABELS[day]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={empForm.active}
                  onChange={(e) => setEmpForm({ ...empForm, active: e.target.checked })}
                />
                <span>Active employee</span>
              </label>
            </div>
          )}

          {tab === "brands" && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Brand name</span>
                <input
                  required
                  value={brandForm.name}
                  onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Pod</span>
                <select
                  required
                  value={brandForm.pod_id}
                  onChange={(e) => setBrandForm({ ...brandForm, pod_id: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.pods ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1 sm:col-span-2">
                <span className="font-bold">Client contact</span>
                <input
                  value={brandForm.client_contact}
                  onChange={(e) =>
                    setBrandForm({ ...brandForm, client_contact: e.target.value })
                  }
                  placeholder="ops@brand.in"
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1 sm:col-span-2">
                <span className="font-bold">Handover notes</span>
                <textarea
                  rows={2}
                  value={brandForm.handover_notes}
                  onChange={(e) =>
                    setBrandForm({ ...brandForm, handover_notes: e.target.value })
                  }
                  className="w-full border border-line rounded p-2.5 bg-sheet"
                />
              </label>
            </div>
          )}

          {tab === "processes" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Brand</span>
                <select
                  required
                  value={procForm.brand_id}
                  onChange={(e) => setProcForm({ ...procForm, brand_id: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.brands ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Process / skill</span>
                <input
                  required
                  list="skill-suggestions"
                  value={procForm.process}
                  onChange={(e) => setProcForm({ ...procForm, process: e.target.value })}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
                <datalist id="skill-suggestions">
                  {DEFAULT_SKILLS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Calendar preset</span>
                <select
                  value={procForm.preset}
                  onChange={(e) => {
                    const key = e.target.value;
                    const found = CALENDAR_PRESETS.find((p) => p.key === key);
                    if (found) {
                      setProcForm({
                        ...procForm,
                        preset: key,
                        working_weekdays: [...found.working_weekdays],
                        works_public_holidays: found.works_public_holidays,
                      });
                    } else {
                      setProcForm({ ...procForm, preset: "custom" });
                    }
                  }}
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {CALENDAR_PRESETS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">Custom weekdays</option>
                </select>
              </label>
              <div className="text-sm space-y-1 sm:col-span-2">
                <span className="font-bold block">Working weekdays</span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_WEEKDAYS.map((day) => {
                    const checked = procForm.working_weekdays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => {
                          const next = checked
                            ? procForm.working_weekdays.filter((d) => d !== day)
                            : [...procForm.working_weekdays, day].sort((a, b) => a - b);
                          setProcForm({
                            ...procForm,
                            working_weekdays: next,
                            preset: detectCalendarPreset(
                              next,
                              procForm.works_public_holidays
                            ),
                          });
                        }}
                        className={`px-2.5 py-1 rounded border text-xs cursor-pointer ${
                          checked
                            ? "bg-ink text-white border-ink"
                            : "bg-sheet text-ink border-line"
                        }`}
                      >
                        {WEEKDAY_LABELS[day]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={procForm.works_public_holidays}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setProcForm({
                      ...procForm,
                      works_public_holidays: checked,
                      preset: detectCalendarPreset(
                        procForm.working_weekdays,
                        checked
                      ),
                    });
                  }}
                />
                <span>Works public holidays</span>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Window start</span>
                <input
                  required
                  type="time"
                  value={procForm.window_start}
                  onChange={(e) =>
                    setProcForm({ ...procForm, window_start: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Window end</span>
                <input
                  required
                  type="time"
                  value={procForm.window_end}
                  onChange={(e) =>
                    setProcForm({ ...procForm, window_end: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-sm space-y-1">
                  <span className="font-bold">Min staff</span>
                  <input
                    required
                    type="number"
                    min="1"
                    value={procForm.min_staff}
                    onChange={(e) =>
                      setProcForm({ ...procForm, min_staff: e.target.value })
                    }
                    className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                  />
                </label>
                <label className="text-sm space-y-1">
                  <span className="font-bold">Hours / person</span>
                  <input
                    required
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={procForm.effort_hours_per_person}
                    onChange={(e) =>
                      setProcForm({
                        ...procForm,
                        effort_hours_per_person: e.target.value,
                      })
                    }
                    className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === "overrides" && (
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Brand process</span>
                <select
                  required
                  value={overrideForm.brand_process_id}
                  onChange={(e) =>
                    setOverrideForm({
                      ...overrideForm,
                      brand_process_id: e.target.value,
                    })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.brand_processes ?? []).map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {procLabel(bp.id)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Date</span>
                <input
                  required
                  type="date"
                  value={overrideForm.date}
                  onChange={(e) =>
                    setOverrideForm({ ...overrideForm, date: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Override min staff</span>
                <input
                  required
                  type="number"
                  min="0"
                  value={overrideForm.min_staff}
                  onChange={(e) =>
                    setOverrideForm({
                      ...overrideForm,
                      min_staff: e.target.value,
                    })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
            </div>
          )}

          {tab === "assignments" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Employee</span>
                <select
                  required
                  value={asgForm.employee_id}
                  onChange={(e) =>
                    setAsgForm({ ...asgForm, employee_id: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.employees ?? []).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.shift_start}-{emp.shift_end})
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Brand process</span>
                <select
                  required
                  value={asgForm.brand_process_id}
                  onChange={(e) =>
                    setAsgForm({ ...asgForm, brand_process_id: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.brand_processes ?? []).map((bp) => (
                    <option key={bp.id} value={bp.id}>
                      {procLabel(bp.id)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Role</span>
                <select
                  value={asgForm.role}
                  onChange={(e) =>
                    setAsgForm({
                      ...asgForm,
                      role: e.target.value as "primary" | "backup",
                    })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  <option value="primary">Primary</option>
                  <option value="backup">Backup</option>
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Priority</span>
                <input
                  required
                  type="number"
                  min="1"
                  value={asgForm.priority}
                  onChange={(e) =>
                    setAsgForm({ ...asgForm, priority: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
            </div>
          )}

          {tab === "holidays" && (
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Date</span>
                <input
                  required
                  type="date"
                  value={holidayForm.date}
                  onChange={(e) =>
                    setHolidayForm({ ...holidayForm, date: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Holiday name</span>
                <input
                  required
                  value={holidayForm.name}
                  onChange={(e) =>
                    setHolidayForm({ ...holidayForm, name: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
            </div>
          )}

          {tab === "leaves" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Employee</span>
                <select
                  required
                  value={leaveForm.employee_id}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, employee_id: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.employees ?? []).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Date</span>
                <input
                  required
                  type="date"
                  value={leaveForm.date}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, date: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Type</span>
                <select
                  value={leaveForm.type}
                  onChange={(e) =>
                    setLeaveForm({
                      ...leaveForm,
                      type: e.target.value as "planned" | "sick" | "comp_off",
                    })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  <option value="planned">Planned</option>
                  <option value="sick">Sick</option>
                  <option value="comp_off">Comp-off</option>
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Status</span>
                <select
                  value={leaveForm.status}
                  onChange={(e) =>
                    setLeaveForm({
                      ...leaveForm,
                      status: e.target.value as
                        | "pending"
                        | "approved"
                        | "rejected",
                    })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>
            </div>
          )}

          {tab === "unavailability" && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="text-sm space-y-1">
                <span className="font-bold">Employee</span>
                <select
                  required
                  value={unavailForm.employee_id}
                  onChange={(e) =>
                    setUnavailForm({
                      ...unavailForm,
                      employee_id: e.target.value,
                    })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  {(data?.employees ?? []).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm space-y-1">
                <span className="font-bold">Type</span>
                <select
                  value={unavailForm.mode}
                  onChange={(e) =>
                    setUnavailForm({
                      ...unavailForm,
                      mode: e.target.value as "weekday" | "date",
                    })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                >
                  <option value="weekday">Recurring weekday</option>
                  <option value="date">Specific date</option>
                </select>
              </label>
              {unavailForm.mode === "weekday" ? (
                <label className="text-sm space-y-1">
                  <span className="font-bold">Weekday</span>
                  <select
                    value={unavailForm.weekday}
                    onChange={(e) =>
                      setUnavailForm({ ...unavailForm, weekday: e.target.value })
                    }
                    className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                  >
                    {ALL_WEEKDAYS.map((d) => (
                      <option key={d} value={d}>
                        {WEEKDAY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="text-sm space-y-1">
                  <span className="font-bold">Date</span>
                  <input
                    required
                    type="date"
                    value={unavailForm.date}
                    onChange={(e) =>
                      setUnavailForm({ ...unavailForm, date: e.target.value })
                    }
                    className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                  />
                </label>
              )}
              <label className="text-sm space-y-1">
                <span className="font-bold">Note</span>
                <input
                  value={unavailForm.note}
                  onChange={(e) =>
                    setUnavailForm({ ...unavailForm, note: e.target.value })
                  }
                  className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
                />
              </label>
            </div>
          )}

    </>
  );
}
