"use client";

import React, { useState } from "react";
import { LeaveView } from "./LeaveView";
import { DrillView } from "./DrillView";

type Tab = "leave" | "drill";

export function ChangesView() {
  const [tab, setTab] = useState<Tab>("leave");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
        <h1 className="text-2xl font-display font-bold tracking-tight">Changes</h1>
        <div className="flex items-center gap-1" role="tablist" aria-label="Changes sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "leave"}
            onClick={() => setTab("leave")}
            className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
              tab === "leave"
                ? "bg-ultramarine text-white"
                : "text-ink-muted hover:text-ink hover:bg-sheet"
            }`}
          >
            Leave &amp; history
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "drill"}
            onClick={() => setTab("drill")}
            className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
              tab === "drill"
                ? "bg-ultramarine text-white"
                : "text-ink-muted hover:text-ink hover:bg-sheet"
            }`}
          >
            What if someone is away
          </button>
        </div>
      </div>

      {tab === "leave" ? <LeaveView /> : <DrillView />}
    </div>
  );
}
