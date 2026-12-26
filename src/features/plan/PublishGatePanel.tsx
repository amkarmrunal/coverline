"use client";

import React from "react";
import { X } from "lucide-react";
import type { Roster } from "@/lib/data/types";

export function PublishGatePanel({
  month,
  roster,
  totalHardCount,
  publishReason,
  setPublishReason,
  publishError,
  publishing,
  onPublish,
  onClose,
}: {
  month: string;
  roster: Roster;
  totalHardCount: number;
  publishReason: string;
  setPublishReason: (v: string) => void;
  publishError: string | null;
  publishing: boolean;
  onPublish: () => void;
  onClose: () => void;
}) {
  return (
    <div className="bg-sheet border border-ink rounded p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-base">
            Publish {month} roster v{roster.version}
          </h2>
          <p className="text-sm text-ink-muted">
            {totalHardCount === 0
              ? "No problems found. Ready to publish."
              : `${totalHardCount} problem${totalHardCount === 1 ? "" : "s"} remain unresolved. Add a short reason to publish anyway.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-ink-muted hover:text-ink cursor-pointer"
          aria-label="Close publish gate"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {publishError && (
        <div className="text-sm text-raspberry bg-[#FDEBF1] border border-raspberry rounded px-3 py-2">
          {publishError}
        </div>
      )}

      <label className="block text-sm space-y-1">
        <span className="font-bold">
          {totalHardCount > 0
            ? "Reason for publishing with gaps (required, saved in change log)"
            : "Publish note (optional)"}
        </span>
        <input
          value={publishReason}
          onChange={(e) => setPublishReason(e.target.value)}
          placeholder="e.g. Kaveri Craft client notified of Tamil CS gap on 26 Jan"
          className="w-full h-9 border border-line rounded px-2.5 bg-sheet"
        />
      </label>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={publishing}
          onClick={onPublish}
          className={`h-9 px-4 rounded text-white text-sm font-bold cursor-pointer disabled:opacity-50 ${
            totalHardCount > 0 ? "bg-raspberry" : "bg-pine"
          }`}
        >
          {publishing
            ? "Publishing..."
            : totalHardCount > 0
              ? "Publish with gaps"
              : "Publish roster"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-4 rounded border border-line bg-sheet text-sm cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
