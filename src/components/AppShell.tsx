"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useCoverLine } from "./CoverLineProvider";

const NAV_ITEMS = [
  { href: "/", label: "Plan", match: (p: string) => p === "/" },
  { href: "/roster", label: "Roster", match: (p: string) => p.startsWith("/roster") },
  { href: "/changes", label: "Changes", match: (p: string) => p.startsWith("/changes") },
  { href: "/team-and-rules", label: "Team and rules", match: (p: string) => p.startsWith("/team-and-rules") },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data, actor, setActor, resetDemoData } = useCoverLine();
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
      "Reset all data back to the January 2027 demo data? Your edits will be cleared."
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
    <div className="min-h-screen flex flex-col text-ink">
      {/* Warm translucent top navigation bar */}
      <header className="sticky top-0 z-30 bg-sheet/90 backdrop-blur-md border-b border-line shadow-soft">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              href="/"
              className="font-display font-bold text-lg text-ink whitespace-nowrap flex items-center gap-2.5 group"
            >
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-ultramarine/15 transition-transform duration-200 group-hover:scale-105">
                <span className="w-2.5 h-2.5 rounded-full bg-ultramarine" />
              </span>
              CoverLine
            </Link>

            <nav
              className="hidden sm:flex items-center gap-1 bg-mist/70 p-1 rounded-full border border-line/70"
              aria-label="Main"
            >
              {NAV_ITEMS.map((item) => {
                const active = item.match(pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm whitespace-nowrap transition-all duration-200 ${
                      active
                        ? "bg-sheet text-ink font-semibold shadow-sm border border-line/80"
                        : "text-ink-muted hover:text-ink border border-transparent"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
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
              className="h-9 text-xs bg-sheet border border-line rounded-full px-3 text-ink max-w-[175px] sm:max-w-none transition-colors hover:border-ultramarine/50"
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
              className="h-9 px-3 rounded-full border border-line bg-sheet hover:bg-mist text-xs font-medium text-ink inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resetting ? "animate-spin" : ""}`} />
              <span className="hidden md:inline">
                {resetting ? "Resetting..." : "Reset demo"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile menu row */}
        <nav
          className="sm:hidden flex overflow-x-auto border-t border-line px-3 py-2 gap-1.5"
          aria-label="Mobile main"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1 rounded-full text-xs whitespace-nowrap transition-colors ${
                  active
                    ? "bg-ultramarine text-white font-semibold"
                    : "text-ink-muted bg-mist/70"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
