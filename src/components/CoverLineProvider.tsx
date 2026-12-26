"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CoverLineData, EntityName } from "@/lib/data/types";

export interface ActorSelection {
  mode: "manager" | "pod_lead";
  podId: string | null;
  label: string;
}

interface CoverLineContextValue {
  data: CoverLineData | null;
  storageMode: "supabase" | "local";
  loading: boolean;
  error: string | null;
  actor: ActorSelection;
  setActor: (actor: ActorSelection) => void;
  activePodId: string | null;
  month: string;
  setMonth: (month: string) => void;
  refreshData: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  generateRosterForMonth: (month: string) => Promise<void>;
  createRecord: (
    entity: EntityName,
    payload: Record<string, unknown>
  ) => Promise<void>;
  updateRecord: (
    entity: EntityName,
    id: string,
    payload: Record<string, unknown>
  ) => Promise<void>;
  deleteRecord: (entity: EntityName, id: string) => Promise<void>;
}

const CoverLineContext = createContext<CoverLineContextValue | null>(null);

export function CoverLineProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, setData] = useState<CoverLineData | null>(null);
  const [storageMode, setStorageMode] = useState<"supabase" | "local">("local");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState("2027-01");
  const [actor, setActor] = useState<ActorSelection>({
    mode: "manager",
    podId: null,
    label: "Operations manager",
  });

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/data", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load data");
      setData(json.data);
      setStorageMode(json.storageMode ?? "local");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const resetDemoData = useCallback(async () => {
    const res = await fetch("/api/reset", { method: "POST" });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? "Failed to reset demo data");
    setData(json.data);
    setStorageMode(json.storageMode ?? "local");
  }, []);

  const generateRosterForMonth = useCallback(
    async (targetMonth: string) => {
      const res = await fetch("/api/rosters/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: targetMonth, actor: actor.label }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to generate roster");
      await refreshData();
    },
    [actor.label, refreshData]
  );

  const createRecord = useCallback(
    async (entity: EntityName, payload: Record<string, unknown>) => {
      const res = await fetch(`/api/entities/${entity}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to create record");
      await refreshData();
    },
    [refreshData]
  );

  const updateRecord = useCallback(
    async (
      entity: EntityName,
      id: string,
      payload: Record<string, unknown>
    ) => {
      const res = await fetch(`/api/entities/${entity}/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to update record");
      await refreshData();
    },
    [refreshData]
  );

  const deleteRecord = useCallback(
    async (entity: EntityName, id: string) => {
      const res = await fetch(`/api/entities/${entity}/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to delete record");
      await refreshData();
    },
    [refreshData]
  );

  const value = useMemo<CoverLineContextValue>(
    () => ({
      data,
      storageMode,
      loading,
      error,
      actor,
      setActor,
      activePodId: actor.mode === "pod_lead" ? actor.podId : null,
      month,
      setMonth,
      refreshData,
      resetDemoData,
      generateRosterForMonth,
      createRecord,
      updateRecord,
      deleteRecord,
    }),
    [
      data,
      storageMode,
      loading,
      error,
      actor,
      month,
      refreshData,
      resetDemoData,
      generateRosterForMonth,
      createRecord,
      updateRecord,
      deleteRecord,
    ]
  );

  return (
    <CoverLineContext.Provider value={value}>
      {children}
    </CoverLineContext.Provider>
  );
}

export function useCoverLine() {
  const ctx = useContext(CoverLineContext);
  if (!ctx) {
    throw new Error("useCoverLine must be used within CoverLineProvider");
  }
  return ctx;
}
