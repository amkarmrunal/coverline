"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  CalendarDays,
  CalendarOff,
  LayoutList,
  RotateCcw,
  Settings,
  ShieldAlert,
} from "lucide-react";
import { useCoverLine } from "./CoverLineProvider";

const NAV_ITEMS = [
  { href: "/", label: "Coverage", icon: LayoutList },
  { href: "/today", label: "Today", icon: Activity },
  { href: "/roster", label: "Roster", icon: CalendarDays },
  { href: "/leave", label: "Leave", icon: CalendarOff },
  { href: "/drill", label: "Drill", icon: ShieldAlert },
  { href: "/setup", label: "Setup", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data, storageMode, actor, setActor, resetDemoData } = useCoverLine();
  const [resetting, setResetting] = useState(false);

  const actorOptions = [
    { value: "manager", label: "Operations manager", podId: null },
    ...(data?.pods ?? []).map((pod) => {
      const lead = data?.employees.find((e) => e.id === pod.lead_id);
      return {
        value: `pod:${pod.id}`,
        label: lead ? `${lead.name} (${pod.name} lead)` : `${pod.name} lead`,
        podId: pod.id,
      };
    }),
  ];

  const currentActorValue =
    actor.mode === "manager" ? "manager" : `pod:${actor.podId ?? ""}`;

  async function handleReset() {
    const confirmed = window.confirm(
      "Reset all data back to the January 2027 demo seed? Any custom edits will be cleared."
    );
    if (!confirmed) return;
    setResetting(true);
    try {
      await resetDemoData();
      setActor({ mode: "manager", podId: null, label: "Operations manager" });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to reset demo data");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-mist text-ink">
      {/* Slim ink navigation rail (desktop) */}
      <aside className="hidden md:flex md:w-[76px] md:shrink-0 flex-col bg-ink text-white sticky top-0 h-screen">
        <Link
          href="/"
          className="flex flex-col items-center justify-center py-4 border-b border-white/15"
          title="CoverLine"
        >
          <span className="font-display font-bold text-lg tracking-tight leading-none">
            CL
          </span>
          <span className="mt-1.5 block w-7 h-1 bg-ultramarine rounded-[1px]" />
        </Link>

        <nav className="flex-1 flex flex-col gap-1 py-3 px-1.5" aria-label="Main">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-ultramarine text-white"
                    : "text-white/75 hover:text-white hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-2 border-t border-white/15 text-center text-[10px] text-white/60">
          Jan 2027
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-sheet border-b border-line px-4 md:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="font-display font-bold text-lg tracking-tight text-ink whitespace-nowrap"
            >
              CoverLine
            </Link>
            <span
              className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded border border-line text-ink-muted whitespace-nowrap"
              title={
                storageMode === "supabase"
                  ? "Connected to Supabase Postgres (server-side)"
                  : "Using local server-side JSON store (.data/coverline-store.json). Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local for Postgres."
              }
            >
              {storageMode === "supabase" ? "Supabase" : "Local store"}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="sr-only" htmlFor="actor-switch">
              Switch view role
            </label>
            <select
              id="actor-switch"
              value={currentActorValue}
              onChange={(e) => {
                const val = e.target.value;
                const found = actorOptions.find((o) => o.value === val);
                if (!found || found.value === "manager") {
                  setActor({
                    mode: "manager",
                    podId: null,
                    label: "Operations manager",
                  });
                } else {
                  setActor({
                    mode: "pod_lead",
                    podId: found.podId,
                    label: found.label,
                  });
                }
              }}
              className="h-8 text-xs sm:text-sm bg-sheet border border-line rounded px-2.5 text-ink max-w-[180px] sm:max-w-none"
            >
              {actorOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="h-8 px-2.5 rounded border border-line bg-sheet hover:bg-mist text-xs sm:text-sm text-ink inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {resetting ? "Resetting..." : "Reset demo data"}
              </span>
            </button>
          </div>
        </header>

        {/* Mobile navigation bar */}
        <nav
          className="md:hidden flex overflow-x-auto bg-ink text-white border-b border-white/15 px-2 py-1.5 gap-1"
          aria-label="Mobile main"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs whitespace-nowrap ${
                  active ? "bg-ultramarine text-white" : "text-white/80"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
