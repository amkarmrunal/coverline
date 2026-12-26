"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import { SetupFormFields } from "./SetupFormFields";
import { SetupTable } from "./SetupTable";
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
} from "@/lib/data/types";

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

const TABS: { key: TabKey; label: string; singular: string }[] = [
  { key: "brands", label: "Brands", singular: "Brand" },
  { key: "processes", label: "Processes", singular: "Process" },
  { key: "assignments", label: "Assignments", singular: "Assignment" },
  { key: "employees", label: "Employees", singular: "Employee" },
  { key: "pods", label: "Pods", singular: "Pod" },
  { key: "overrides", label: "Overrides", singular: "Override" },
  { key: "holidays", label: "Holidays", singular: "Holiday" },
  { key: "leaves", label: "Leave", singular: "Leave" },
  { key: "unavailability", label: "Unavailability", singular: "Unavailability" },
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

  useEffect(() => {
    if (!showForm) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowForm(false);
        setEditingId(null);
        setFormError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showForm]);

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
            Team and rules
          </h1>
          <p className="text-sm text-ink-muted">
            Manage pods, people, brands, schedules, holidays, and leave rules.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="h-9 px-3.5 rounded bg-ultramarine text-white text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add {TABS.find((t) => t.key === tab)?.singular.toLowerCase()}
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

      {/* Centered Pop-up Modal Editor (rendered in document.body so it always centers on screen) */}
      {showForm &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            onClick={closeForm}
          >
            <form
              onSubmit={handleSubmit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-sheet border border-line rounded-xl shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5 bg-mist/40 shrink-0">
                <h2 className="font-display font-bold text-lg text-ink">
                  {editingId ? "Edit" : "New"}{" "}
                  {TABS.find((t) => t.key === tab)?.singular}
                </h2>
                <button
                  type="button"
                  onClick={closeForm}
                  className="p-1.5 rounded-full text-ink-muted hover:text-ink hover:bg-mist cursor-pointer"
                  aria-label="Close form"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                {formError && (
                  <div className="text-sm text-raspberry border border-raspberry bg-[#FBEAEA] px-3 py-2 rounded-lg">
                    {formError}
                  </div>
                )}

                <SetupFormFields tab={tab} data={data} podForm={podForm} setPodForm={setPodForm} empForm={empForm} setEmpForm={setEmpForm} brandForm={brandForm} setBrandForm={setBrandForm} procForm={procForm} setProcForm={setProcForm} overrideForm={overrideForm} setOverrideForm={setOverrideForm} asgForm={asgForm} setAsgForm={setAsgForm} holidayForm={holidayForm} setHolidayForm={setHolidayForm} leaveForm={leaveForm} setLeaveForm={setLeaveForm} unavailForm={unavailForm} setUnavailForm={setUnavailForm} procLabel={procLabel} />
              </div>

              <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-line bg-mist/30 shrink-0">
                <button
                  type="button"
                  onClick={closeForm}
                  className="h-9 px-4 rounded-full border border-line bg-sheet hover:bg-mist text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-5 rounded-full bg-ultramarine text-white text-sm font-semibold disabled:opacity-50 cursor-pointer hover:opacity-95"
                >
                  {saving ? "Saving..." : editingId ? "Save changes" : "Create"}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Tables */}
      <SetupTable tab={tab} data={data} maps={maps} filteredBrands={filteredBrands} filteredProcesses={filteredProcesses} filteredAssignments={filteredAssignments} filteredEmployees={filteredEmployees} filteredPods={filteredPods} filteredOverrides={filteredOverrides} filteredLeaves={filteredLeaves} filteredUnavail={filteredUnavail} formatCalendar={formatCalendar} procLabel={procLabel} editPod={editPod} editEmployee={editEmployee} editBrand={editBrand} editProcess={editProcess} editOverride={editOverride} editAssignment={editAssignment} editHoliday={editHoliday} editLeave={editLeave} editUnavail={editUnavail} handleDelete={handleDelete} />
    </div>
  );
}
