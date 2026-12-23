"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useCoverLine } from "@/components/CoverLineProvider";
import {
  CALENDAR_PRESETS,
  DEFAULT_SKILLS,
  WEEKDAY_LABELS,
  detectCalendarPreset,
  type Assignment,
  type Brand,
  type BrandProcess,
  type CoverageOverride,
  type Employee,
  type Holiday,
  type Leave,
  type Pod,
  type Unavailability,
  type Weekday,
} from "@/lib/types";

type TabKey =
  | "brands"
  | "processes"
  | "assignments"
  | "employees"
  | "pods"
  | "overrides"
  | "holidays"
  | "leaves"
  | "unavailability";

const TABS: { key: TabKey; label: string }[] = [
  { key: "brands", label: "Brands" },
  { key: "processes", label: "Processes" },
  { key: "assignments", label: "Assignments" },
  { key: "employees", label: "Employees" },
  { key: "pods", label: "Pods" },
  { key: "overrides", label: "Overrides" },
  { key: "holidays", label: "Holidays" },
  { key: "leaves", label: "Leave" },
  { key: "unavailability", label: "Unavailability" },
];

const ALL_WEEKDAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export function SetupWorkspace() {
  const {
    data,
    loading,
    error,
    activePodId,
    createRecord,
    updateRecord,
    deleteRecord,
  } = useCoverLine();

  const [tab, setTab] = useState<TabKey>("brands");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit / create modal state per tab
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Generic form states
  const [podForm, setPodForm] = useState({ name: "", lead_id: "" });
  const [empForm, setEmpForm] = useState({
    name: "",
    pod_id: "",
    skillsText: "CS, ACC, Retention, NDR",
    shift_start: "09:00",
    shift_end: "18:00",
    daily_capacity_hours: "8",
    offs_per_week: "1",
    preferred_off_days: [0] as Weekday[],
    active: true,
  });
  const [brandForm, setBrandForm] = useState({
    name: "",
    pod_id: "",
    client_contact: "",
    handover_notes: "",
  });
  const [procForm, setProcForm] = useState({
    brand_id: "",
    process: "CS",
    preset: "all_365" as string,
    working_weekdays: [0, 1, 2, 3, 4, 5, 6] as Weekday[],
    works_public_holidays: true,
    window_start: "09:00",
    window_end: "18:00",
    min_staff: "1",
    effort_hours_per_person: "1.5",
  });
  const [overrideForm, setOverrideForm] = useState({
    brand_process_id: "",
    date: "2027-01-26",
    min_staff: "2",
  });
  const [asgForm, setAsgForm] = useState({
    employee_id: "",
    brand_process_id: "",
    role: "primary" as "primary" | "backup",
    priority: "1",
  });
  const [holidayForm, setHolidayForm] = useState({
    date: "2027-01-15",
    name: "",
  });
  const [leaveForm, setLeaveForm] = useState({
    employee_id: "",
    date: "2027-01-20",
    type: "planned" as "planned" | "sick" | "comp_off",
    status: "pending" as "pending" | "approved" | "rejected",
  });
  const [unavailForm, setUnavailForm] = useState({
    employee_id: "",
    mode: "weekday" as "weekday" | "date",
    weekday: "3",
    date: "2027-01-20",
    note: "",
  });

  const maps = useMemo(() => {
    const pods = new Map((data?.pods ?? []).map((p) => [p.id, p]));
    const emps = new Map((data?.employees ?? []).map((e) => [e.id, e]));
    const brands = new Map((data?.brands ?? []).map((b) => [b.id, b]));
    const procs = new Map((data?.brand_processes ?? []).map((bp) => [bp.id, bp]));
    return { pods, emps, brands, procs };
  }, [data]);

  const filteredPods = useMemo(
    () =>
      (data?.pods ?? []).filter((p) => !activePodId || p.id === activePodId),
    [data, activePodId]
  );

  const filteredEmployees = useMemo(
    () =>
      (data?.employees ?? []).filter(
        (e) => !activePodId || e.pod_id === activePodId
      ),
    [data, activePodId]
  );

  const filteredBrands = useMemo(
    () =>
      (data?.brands ?? []).filter(
        (b) => !activePodId || b.pod_id === activePodId
      ),
    [data, activePodId]
  );

  const filteredProcesses = useMemo(() => {
    const brandIds = new Set(filteredBrands.map((b) => b.id));
    return (data?.brand_processes ?? []).filter((bp) =>
      brandIds.has(bp.brand_id)
    );
  }, [data, filteredBrands]);

  const filteredAssignments = useMemo(() => {
    const procIds = new Set(filteredProcesses.map((bp) => bp.id));
    return (data?.assignments ?? []).filter((a) =>
      procIds.has(a.brand_process_id)
    );
  }, [data, filteredProcesses]);

  const filteredOverrides = useMemo(() => {
    const procIds = new Set(filteredProcesses.map((bp) => bp.id));
    return (data?.coverage_overrides ?? []).filter((o) =>
      procIds.has(o.brand_process_id)
    );
  }, [data, filteredProcesses]);

  const filteredLeaves = useMemo(() => {
    const empIds = new Set(filteredEmployees.map((e) => e.id));
    return (data?.leaves ?? []).filter((l) => empIds.has(l.employee_id));
  }, [data, filteredEmployees]);

  const filteredUnavail = useMemo(() => {
    const empIds = new Set(filteredEmployees.map((e) => e.id));
    return (data?.unavailability ?? []).filter((u) =>
      empIds.has(u.employee_id)
    );
  }, [data, filteredEmployees]);

  function openNew() {
    setFormError(null);
    setEditingId(null);
    const defaultPod = activePodId ?? data?.pods[0]?.id ?? "";
    const defaultBrand = filteredBrands[0]?.id ?? data?.brands[0]?.id ?? "";
    const defaultProc =
      filteredProcesses[0]?.id ?? data?.brand_processes[0]?.id ?? "";
    const defaultEmp =
      filteredEmployees[0]?.id ?? data?.employees[0]?.id ?? "";

    setPodForm({ name: "", lead_id: "" });
    setEmpForm({
      name: "",
      pod_id: defaultPod,
      skillsText: "CS, ACC, Retention, NDR",
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: "8",
      offs_per_week: "1",
      preferred_off_days: [0],
      active: true,
    });
    setBrandForm({
      name: "",
      pod_id: defaultPod,
      client_contact: "",
      handover_notes: "",
    });
    setProcForm({
      brand_id: defaultBrand,
      process: "CS",
      preset: "all_365",
      working_weekdays: [0, 1, 2, 3, 4, 5, 6],
      works_public_holidays: true,
      window_start: "09:00",
      window_end: "18:00",
      min_staff: "1",
      effort_hours_per_person: "1.5",
    });
    setOverrideForm({
      brand_process_id: defaultProc,
      date: "2027-01-26",
      min_staff: "2",
    });
    setAsgForm({
      employee_id: defaultEmp,
      brand_process_id: defaultProc,
      role: "primary",
      priority: "1",
    });
    setHolidayForm({ date: "2027-01-15", name: "" });
    setLeaveForm({
      employee_id: defaultEmp,
      date: "2027-01-20",
      type: "planned",
      status: "pending",
    });
    setUnavailForm({
      employee_id: defaultEmp,
      mode: "weekday",
      weekday: "3",
      date: "2027-01-20",
      note: "",
    });
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setFormError(null);
  }

  function editPod(p: Pod) {
    setPodForm({ name: p.name, lead_id: p.lead_id ?? "" });
    setEditingId(p.id);
    setFormError(null);
    setShowForm(true);
  }

  function editEmployee(e: Employee) {
    setEmpForm({
      name: e.name,
      pod_id: e.pod_id,
      skillsText: e.skills.join(", "),
      shift_start: e.shift_start,
      shift_end: e.shift_end,
      daily_capacity_hours: String(e.daily_capacity_hours),
      offs_per_week: String(e.offs_per_week),
      preferred_off_days: [...e.preferred_off_days],
      active: e.active,
    });
    setEditingId(e.id);
    setFormError(null);
    setShowForm(true);
  }

  function editBrand(b: Brand) {
    setBrandForm({
      name: b.name,
      pod_id: b.pod_id,
      client_contact: b.client_contact,
      handover_notes: b.handover_notes,
    });
    setEditingId(b.id);
    setFormError(null);
    setShowForm(true);
  }

  function editProcess(bp: BrandProcess) {
    const preset = detectCalendarPreset(
      bp.working_weekdays,
      bp.works_public_holidays
    );
    setProcForm({
      brand_id: bp.brand_id,
      process: bp.process,
      preset,
      working_weekdays: [...bp.working_weekdays],
      works_public_holidays: bp.works_public_holidays,
      window_start: bp.window_start,
      window_end: bp.window_end,
      min_staff: String(bp.min_staff),
      effort_hours_per_person: String(bp.effort_hours_per_person),
    });
    setEditingId(bp.id);
    setFormError(null);
    setShowForm(true);
  }

  function editOverride(o: CoverageOverride) {
    setOverrideForm({
      brand_process_id: o.brand_process_id,
      date: o.date,
      min_staff: String(o.min_staff),
    });
    setEditingId(o.id);
    setFormError(null);
    setShowForm(true);
  }

  function editAssignment(a: Assignment) {
    setAsgForm({
      employee_id: a.employee_id,
      brand_process_id: a.brand_process_id,
      role: a.role,
      priority: String(a.priority),
    });
    setEditingId(a.id);
    setFormError(null);
    setShowForm(true);
  }

  function editHoliday(h: Holiday) {
    setHolidayForm({ date: h.date, name: h.name });
    setEditingId(h.id);
    setFormError(null);
    setShowForm(true);
  }

  function editLeave(l: Leave) {
    setLeaveForm({
      employee_id: l.employee_id,
      date: l.date,
      type: l.type,
      status: l.status,
    });
    setEditingId(l.id);
    setFormError(null);
    setShowForm(true);
  }

  function editUnavail(u: Unavailability) {
    setUnavailForm({
      employee_id: u.employee_id,
      mode: u.weekday !== null ? "weekday" : "date",
      weekday: u.weekday !== null ? String(u.weekday) : "0",
      date: u.date ?? "2027-01-20",
      note: u.note,
    });
    setEditingId(u.id);
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      let entity:
        | "pods"
        | "employees"
        | "brands"
        | "brand_processes"
        | "coverage_overrides"
        | "assignments"
        | "holidays"
        | "leaves"
        | "unavailability";
      let payload: Record<string, unknown>;

      switch (tab) {
        case "pods":
          entity = "pods";
          payload = { name: podForm.name, lead_id: podForm.lead_id || null };
          break;
        case "employees":
          entity = "employees";
          payload = {
            name: empForm.name,
            pod_id: empForm.pod_id,
            skills: empForm.skillsText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            shift_start: empForm.shift_start,
            shift_end: empForm.shift_end,
            daily_capacity_hours: Number(empForm.daily_capacity_hours),
            offs_per_week: Number(empForm.offs_per_week),
            preferred_off_days: empForm.preferred_off_days,
            active: empForm.active,
          };
          break;
        case "brands":
          entity = "brands";
          payload = {
            name: brandForm.name,
            pod_id: brandForm.pod_id,
            client_contact: brandForm.client_contact,
            handover_notes: brandForm.handover_notes,
          };
          break;
        case "processes":
          entity = "brand_processes";
          payload = {
            brand_id: procForm.brand_id,
            process: procForm.process,
            working_weekdays: procForm.working_weekdays,
            works_public_holidays: procForm.works_public_holidays,
            window_start: procForm.window_start,
            window_end: procForm.window_end,
            min_staff: Number(procForm.min_staff),
            effort_hours_per_person: Number(procForm.effort_hours_per_person),
          };
          break;
        case "overrides":
          entity = "coverage_overrides";
          payload = {
            brand_process_id: overrideForm.brand_process_id,
            date: overrideForm.date,
            min_staff: Number(overrideForm.min_staff),
          };
          break;
        case "assignments":
          entity = "assignments";
          payload = {
            employee_id: asgForm.employee_id,
            brand_process_id: asgForm.brand_process_id,
            role: asgForm.role,
            priority: Number(asgForm.priority),
          };
          break;
        case "holidays":
          entity = "holidays";
          payload = { date: holidayForm.date, name: holidayForm.name };
          break;
        case "leaves":
          entity = "leaves";
          payload = {
            employee_id: leaveForm.employee_id,
            date: leaveForm.date,
            type: leaveForm.type,
            status: leaveForm.status,
          };
          break;
        case "unavailability":
          entity = "unavailability";
          payload = {
            employee_id: unavailForm.employee_id,
            weekday:
              unavailForm.mode === "weekday"
                ? Number(unavailForm.weekday)
                : null,
            date: unavailForm.mode === "date" ? unavailForm.date : null,
            note: unavailForm.note,
          };
          break;
      }

      if (editingId) {
        await updateRecord(entity, editingId, payload);
      } else {
        await createRecord(entity, payload);
      }
      closeForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(
    entity:
      | "pods"
      | "employees"
      | "brands"
      | "brand_processes"
      | "coverage_overrides"
      | "assignments"
      | "holidays"
      | "leaves"
      | "unavailability",
    id: string,
    label: string
  ) {
    if (!window.confirm(`Delete "${label}"?`)) return;
    try {
      await deleteRecord(entity, id);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    }
  }

  function formatCalendar(bp: BrandProcess): string {
    const key = detectCalendarPreset(
      bp.working_weekdays,
      bp.works_public_holidays
    );
    const preset = CALENDAR_PRESETS.find((p) => p.key === key);
    if (preset) return preset.label;
    const days = bp.working_weekdays.map((d) => WEEKDAY_LABELS[d]).join(", ");
    return `${days}${bp.works_public_holidays ? " + holidays" : " (no holidays)"}`;
  }

  function procLabel(bpId: string): string {
    const bp = maps.procs.get(bpId);
    if (!bp) return bpId;
    const brand = maps.brands.get(bp.brand_id);
    return `${brand?.name ?? "Unknown"} — ${bp.process}`;
  }

  if (loading && !data) {
    return (
      <div className="bg-sheet border border-line rounded p-6 text-sm text-ink-muted">
        Loading workspace data...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-sheet border border-raspberry rounded p-6 text-sm text-raspberry">
        {error}
      </div>
    );
  }

  const tabCounts: Record<TabKey, number> = {
    brands: filteredBrands.length,
    processes: filteredProcesses.length,
    assignments: filteredAssignments.length,
    employees: filteredEmployees.length,
    pods: filteredPods.length,
    overrides: filteredOverrides.length,
    holidays: data?.holidays.length ?? 0,
    leaves: filteredLeaves.length,
    unavailability: filteredUnavail.length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">
            Setup
          </h1>
          <p className="text-sm text-ink-muted">
            Add, edit, and remove teams, brands, calendars, assignments, holidays, and leave. Changes save directly on the server.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="h-9 px-3.5 rounded bg-ultramarine text-white text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add {TABS.find((t) => t.key === tab)?.label.replace(/s$/, "").toLowerCase()}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-line bg-sheet rounded-t">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                closeForm();
              }}
              className={`px-3.5 py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? "border-ultramarine text-ultramarine font-bold"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
              <span className="ml-1.5 text-xs opacity-70">{tabCounts[t.key]}</span>
            </button>
          );
        })}
      </div>

      {/* Inline Editor Panel */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-sheet border border-ultramarine rounded p-4 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-line pb-2">
            <h2 className="font-display font-bold text-base">
              {editingId ? "Edit" : "New"}{" "}
              {TABS.find((t) => t.key === tab)?.label.replace(/s$/, "")}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="text-sm text-raspberry border border-raspberry bg-[#FDEBF1] px-3 py-2 rounded">
              {formError}
            </div>
          )}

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

          <div className="flex items-center gap-2 pt-2 border-t border-line">
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded bg-ultramarine text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : editingId ? "Save changes" : "Create"}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="h-9 px-4 rounded border border-line bg-sheet text-sm cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tables */}
      <div className="bg-sheet border border-line rounded-b overflow-x-auto">
        {tab === "brands" && (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Brand</th>
                <th className="py-2.5 px-3 font-bold">Pod</th>
                <th className="py-2.5 px-3 font-bold">Processes</th>
                <th className="py-2.5 px-3 font-bold">Contact</th>
                <th className="py-2.5 px-3 font-bold">Handover notes</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBrands.map((b) => {
                const procs = (data?.brand_processes ?? []).filter(
                  (bp) => bp.brand_id === b.id
                );
                return (
                  <tr key={b.id} className="border-b border-line hover:bg-mist/30">
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">{b.name}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {maps.pods.get(b.pod_id)?.name ?? b.pod_id}
                    </td>
                    <td className="py-2.5 px-3">
                      {procs.length > 0
                        ? procs.map((p) => p.process).join(", ")
                        : "None yet"}
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted whitespace-nowrap">
                      {b.client_contact || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted max-w-xs truncate">
                      {b.handover_notes || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted bg-mist/60">
                <th className="py-2.5 px-3 font-bold">Name</th>
                <th className="py-2.5 px-3 font-bold">Pod</th>
                <th className="py-2.5 px-3 font-bold">Skills</th>
                <th className="py-2.5 px-3 font-bold">Shift</th>
                <th className="py-2.5 px-3 font-bold">Cap / Offs</th>
                <th className="py-2.5 px-3 font-bold">Preferred off</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp) => (
                <tr key={emp.id} className="border-b border-line hover:bg-mist/30">
                  <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                    {emp.name}
                    {!emp.active && (
                      <span className="ml-1.5 text-xs text-ink-muted">(inactive)</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {maps.pods.get(emp.pod_id)?.name ?? emp.pod_id}
                  </td>
                  <td className="py-2.5 px-3">{emp.skills.join(", ")}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {emp.shift_start}–{emp.shift_end}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {emp.daily_capacity_hours}h / {emp.offs_per_week} off
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {emp.preferred_off_days.map((d) => WEEKDAY_LABELS[d]).join(", ") || "—"}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => editEmployee(emp)}
                      className="p-1.5 text-ink-muted hover:text-ultramarine cursor-pointer"
                      aria-label={`Edit ${emp.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete("employees", emp.id, emp.name)}
                      className="p-1.5 text-ink-muted hover:text-raspberry cursor-pointer"
                      aria-label={`Delete ${emp.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
    </div>
  );
}
