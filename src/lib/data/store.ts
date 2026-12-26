import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createSeedData } from "@/lib/data/seed";
import type { CoverLineData, EntityName } from "@/lib/data/types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "coverline-store.json");

const ALL_TABLES: (keyof CoverLineData)[] = [
  "pods",
  "employees",
  "brands",
  "brand_processes",
  "coverage_overrides",
  "assignments",
  "holidays",
  "unavailability",
  "leaves",
  "rosters",
  "roster_days",
  "duties",
  "change_log",
];

// Delete order respects foreign key dependencies
const DELETE_ORDER: (keyof CoverLineData)[] = [
  "duties",
  "roster_days",
  "change_log",
  "rosters",
  "leaves",
  "unavailability",
  "holidays",
  "assignments",
  "coverage_overrides",
  "brand_processes",
  "brands",
  "employees",
  "pods",
];

let cachedSupabase: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!cachedSupabase) {
    cachedSupabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedSupabase;
}

export function getStorageMode(): "supabase" | "local" {
  return getSupabaseClient() ? "supabase" : "local";
}

function readLocalStore(): CoverLineData {
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createSeedData();
    writeLocalStore(seed);
    return seed;
  }
  const raw = fs.readFileSync(DATA_FILE, "utf8");
  return JSON.parse(raw) as CoverLineData;
}

function writeLocalStore(data: CoverLineData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

const ID_PREFIX: Record<EntityName, string> = {
  pods: "pod",
  employees: "emp",
  brands: "brand",
  brand_processes: "bp",
  coverage_overrides: "ovr",
  assignments: "asg",
  holidays: "hol",
  unavailability: "unavail",
  leaves: "leave",
};

export async function getAllData(): Promise<CoverLineData> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return readLocalStore();
  }

  // Supabase PostgREST caps single responses at 1,000 rows by default.
  // Paginate with .range() so large tables (roster_days, duties) are never truncated.
  const PAGE_SIZE = 1000;
  const result = {} as Record<string, unknown[]>;
  for (const table of ALL_TABLES) {
    const allRows: unknown[] = [];
    let from = 0;
    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .range(from, from + PAGE_SIZE - 1);
      if (error) {
        throw new Error(`Supabase read failed on ${table}: ${error.message}`);
      }
      const chunk = data ?? [];
      allRows.push(...chunk);
      if (chunk.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    result[table] = allRows;
  }
  return result as unknown as CoverLineData;
}

export async function resetDemoData(): Promise<CoverLineData> {
  const seed = createSeedData();
  const supabase = getSupabaseClient();

  if (!supabase) {
    writeLocalStore(seed);
    return seed;
  }

  // Clear existing rows in FK-safe order
  for (const table of DELETE_ORDER) {
    if (table === "pods") {
      await supabase.from("pods").update({ lead_id: null }).not("id", "is", null);
    }
    const { error } = await supabase.from(table).delete().not("id", "is", null);
    if (error) {
      throw new Error(`Supabase clear failed on ${table}: ${error.message}`);
    }
  }

  // Insert pods with null lead_id first to satisfy circular FK with employees
  const podsWithoutLeads = seed.pods.map((p) => ({ ...p, lead_id: null }));
  const { error: podErr } = await supabase.from("pods").insert(podsWithoutLeads);
  if (podErr) throw new Error(`Supabase seed failed on pods: ${podErr.message}`);

  const { error: empErr } = await supabase.from("employees").insert(seed.employees);
  if (empErr) throw new Error(`Supabase seed failed on employees: ${empErr.message}`);

  for (const pod of seed.pods) {
    if (pod.lead_id) {
      const { error } = await supabase
        .from("pods")
        .update({ lead_id: pod.lead_id })
        .eq("id", pod.id);
      if (error) throw new Error(`Supabase lead update failed: ${error.message}`);
    }
  }

  const remaining: (keyof CoverLineData)[] = [
    "brands",
    "brand_processes",
    "coverage_overrides",
    "assignments",
    "holidays",
    "unavailability",
    "leaves",
    "rosters",
    "roster_days",
    "duties",
    "change_log",
  ];
  for (const table of remaining) {
    const rows = seed[table] as unknown as Record<string, unknown>[];
    if (rows.length > 0) {
      const { error } = await supabase.from(table).insert(rows);
      if (error) throw new Error(`Supabase seed failed on ${table}: ${error.message}`);
    }
  }

  return seed;
}

export async function createEntityRecord<K extends EntityName>(
  entity: K,
  record: Record<string, unknown>
): Promise<CoverLineData[K][number]> {
  const id =
    typeof record.id === "string" && record.id.trim().length > 0
      ? record.id.trim()
      : makeId(ID_PREFIX[entity]);
  const payload: Record<string, unknown> = { ...record, id };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from(entity)
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as CoverLineData[K][number];
  }

  const store = readLocalStore();
  // Prevent duplicate assignment for (employee_id, brand_process_id)
  if (entity === "assignments") {
    const dup = store.assignments.find(
      (a) =>
        a.employee_id === payload.employee_id &&
        a.brand_process_id === payload.brand_process_id
    );
    if (dup) {
      throw new Error("This employee is already assigned to this brand process.");
    }
  }
  // Prevent duplicate override for (brand_process_id, date)
  if (entity === "coverage_overrides") {
    const dup = store.coverage_overrides.find(
      (o) =>
        o.brand_process_id === payload.brand_process_id && o.date === payload.date
    );
    if (dup) {
      throw new Error("A coverage override already exists for this process and date.");
    }
  }
  // Prevent duplicate holiday date
  if (entity === "holidays") {
    const dup = store.holidays.find((h) => h.date === payload.date);
    if (dup) {
      throw new Error("A holiday already exists on this date.");
    }
  }

  (store[entity] as unknown as Record<string, unknown>[]).push(payload);
  writeLocalStore(store);
  return payload as unknown as CoverLineData[K][number];
}

export async function updateEntityRecord<K extends EntityName>(
  entity: K,
  id: string,
  updates: Record<string, unknown>
): Promise<CoverLineData[K][number]> {
  const payload = { ...updates, id };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from(entity)
      .update(payload)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as CoverLineData[K][number];
  }

  const store = readLocalStore();
  const list = store[entity] as unknown as Record<string, unknown>[];
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) {
    throw new Error(`Record not found in ${entity}: ${id}`);
  }
  const merged = { ...list[idx], ...payload };
  list[idx] = merged;
  writeLocalStore(store);
  return merged as CoverLineData[K][number];
}

export async function deleteEntityRecord(
  entity: EntityName,
  id: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.from(entity).delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  const store = readLocalStore();

  // Cascade deletes and protect FKs cleanly to mirror Postgres schema
  if (entity === "pods") {
    const hasEmps = store.employees.some((e) => e.pod_id === id);
    const hasBrands = store.brands.some((b) => b.pod_id === id);
    if (hasEmps || hasBrands) {
      throw new Error("Cannot delete a pod that still has employees or brands.");
    }
  }
  if (entity === "employees") {
    store.pods = store.pods.map((p) =>
      p.lead_id === id ? { ...p, lead_id: null } : p
    );
    store.assignments = store.assignments.filter((a) => a.employee_id !== id);
    store.unavailability = store.unavailability.filter((u) => u.employee_id !== id);
    store.leaves = store.leaves.filter((l) => l.employee_id !== id);
  }
  if (entity === "brands") {
    const bpIds = new Set(
      store.brand_processes.filter((bp) => bp.brand_id === id).map((bp) => bp.id)
    );
    store.brand_processes = store.brand_processes.filter((bp) => bp.brand_id !== id);
    store.coverage_overrides = store.coverage_overrides.filter(
      (o) => !bpIds.has(o.brand_process_id)
    );
    store.assignments = store.assignments.filter(
      (a) => !bpIds.has(a.brand_process_id)
    );
  }
  if (entity === "brand_processes") {
    store.coverage_overrides = store.coverage_overrides.filter(
      (o) => o.brand_process_id !== id
    );
    store.assignments = store.assignments.filter((a) => a.brand_process_id !== id);
  }

  const list = store[entity] as unknown as Record<string, unknown>[];
  const next = list.filter((item) => item.id !== id);
  if (next.length === list.length) {
    throw new Error(`Record not found in ${entity}: ${id}`);
  }
  (store as unknown as Record<string, unknown[]>)[entity] = next;
  writeLocalStore(store);
}

/**
 * Replaces a month's roster, roster_days, and duties atomically (in local store)
 * or in FK-safe sequence (in Supabase), and appends an entry to change_log.
 */
export async function saveGeneratedRoster(params: {
  roster: CoverLineData["rosters"][number];
  rosterDays: CoverLineData["roster_days"];
  duties: CoverLineData["duties"];
  actor: string;
  what: string;
  why: string;
}): Promise<void> {
  const { roster, rosterDays, duties, actor, what, why } = params;
  const logEntry: CoverLineData["change_log"][number] = {
    id: makeId("log"),
    roster_id: roster.id,
    actor,
    what,
    why,
    created_at: new Date().toISOString(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    // Delete previous roster for same month (cascades roster_days & duties)
    const { data: existing } = await supabase
      .from("rosters")
      .select("id")
      .eq("month", roster.month);
    if (existing && existing.length > 0) {
      const oldIds = existing.map((r) => r.id as string);
      await supabase.from("rosters").delete().in("id", oldIds);
    }

    const { error: rErr } = await supabase.from("rosters").insert(roster);
    if (rErr) throw new Error(`Failed to save roster: ${rErr.message}`);

    if (rosterDays.length > 0) {
      const { error: rdErr } = await supabase.from("roster_days").insert(rosterDays);
      if (rdErr) throw new Error(`Failed to save roster days: ${rdErr.message}`);
    }
    if (duties.length > 0) {
      const { error: dErr } = await supabase.from("duties").insert(duties);
      if (dErr) throw new Error(`Failed to save duties: ${dErr.message}`);
    }
    const { error: lErr } = await supabase.from("change_log").insert(logEntry);
    if (lErr) throw new Error(`Failed to write change log: ${lErr.message}`);
    return;
  }

  const store = readLocalStore();
  const oldRosterIds = new Set(
    store.rosters.filter((r) => r.month === roster.month).map((r) => r.id)
  );
  const oldRdIds = new Set(
    store.roster_days.filter((rd) => oldRosterIds.has(rd.roster_id)).map((rd) => rd.id)
  );

  store.rosters = store.rosters.filter((r) => !oldRosterIds.has(r.id));
  store.roster_days = store.roster_days.filter((rd) => !oldRosterIds.has(rd.roster_id));
  store.duties = store.duties.filter((d) => !oldRdIds.has(d.roster_day_id));

  store.rosters.push(roster);
  store.roster_days.push(...rosterDays);
  store.duties.push(...duties);
  store.change_log.unshift(logEntry);

  writeLocalStore(store);
}

/**
 * Applies a manual edit to a single roster_day (and its duties), locking the cell
 * and recording a change_log entry.
 */
export async function saveManualCellEdit(params: {
  rosterId: string;
  rosterDay: CoverLineData["roster_days"][number];
  duties: CoverLineData["duties"];
  actor: string;
  what: string;
  why: string;
}): Promise<void> {
  const { rosterId, rosterDay, duties, actor, what, why } = params;
  const lockedDay = { ...rosterDay, locked: true };
  const logEntry: CoverLineData["change_log"][number] = {
    id: makeId("log"),
    roster_id: rosterId,
    actor,
    what,
    why,
    created_at: new Date().toISOString(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { error: rdErr } = await supabase
      .from("roster_days")
      .upsert(lockedDay, { onConflict: "id" });
    if (rdErr) throw new Error(`Failed to save roster day: ${rdErr.message}`);

    await supabase.from("duties").delete().eq("roster_day_id", lockedDay.id);
    if (duties.length > 0) {
      const { error: dErr } = await supabase.from("duties").insert(duties);
      if (dErr) throw new Error(`Failed to save duties: ${dErr.message}`);
    }
    await supabase.from("change_log").insert(logEntry);
    return;
  }

  const store = readLocalStore();
  const idx = store.roster_days.findIndex(
    (rd) =>
      rd.roster_id === rosterId &&
      rd.employee_id === lockedDay.employee_id &&
      rd.date === lockedDay.date
  );
  if (idx >= 0) {
    store.roster_days[idx] = lockedDay;
  } else {
    store.roster_days.push(lockedDay);
  }
  store.duties = store.duties.filter((d) => d.roster_day_id !== lockedDay.id);
  store.duties.push(...duties);
  store.change_log.unshift(logEntry);

  writeLocalStore(store);
}

export async function publishRosterRecord(params: {
  rosterId: string;
  status: "published" | "published_with_gaps";
  actor: string;
  what: string;
  why: string;
}): Promise<void> {
  const { rosterId, status, actor, what, why } = params;
  const logEntry: CoverLineData["change_log"][number] = {
    id: makeId("log"),
    roster_id: rosterId,
    actor,
    what,
    why,
    created_at: new Date().toISOString(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase
      .from("rosters")
      .update({ status })
      .eq("id", rosterId);
    if (error) throw new Error(`Failed to publish roster: ${error.message}`);
    await supabase.from("change_log").insert(logEntry);
    return;
  }

  const store = readLocalStore();
  const r = store.rosters.find((item) => item.id === rosterId);
  if (!r) throw new Error(`Roster not found: ${rosterId}`);
  r.status = status;
  store.change_log.unshift(logEntry);
  writeLocalStore(store);
}

export async function appendChangeLog(params: {
  rosterId: string | null;
  actor: string;
  what: string;
  why: string;
}): Promise<void> {
  const logEntry: CoverLineData["change_log"][number] = {
    id: makeId("log"),
    roster_id: params.rosterId,
    actor: params.actor,
    what: params.what,
    why: params.why,
    created_at: new Date().toISOString(),
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.from("change_log").insert(logEntry);
    return;
  }

  const store = readLocalStore();
  store.change_log.unshift(logEntry);
  writeLocalStore(store);
}
