"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { ChangeMessage } from "@/lib/scheduler";

export function ChangeMessagesPanel({
  title,
  messages,
  onDismiss,
}: {
  title: string;
  messages: ChangeMessage[];
  onDismiss: () => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (messages.length === 0) return null;

  function copyMessage(msg: ChangeMessage) {
    void navigator.clipboard.writeText(msg.text);
    setCopiedId(msg.employee_id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="bg-sheet border border-pine rounded p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-base text-pine">{title}</h2>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs text-ink-muted hover:text-ink cursor-pointer"
        >
          Dismiss
        </button>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        {messages.map((msg) => (
          <div
            key={msg.employee_id}
            className="border border-line rounded p-3 bg-mist/40 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">{msg.employee_name}</span>
              <button
                type="button"
                onClick={() => copyMessage(msg)}
                className="inline-flex items-center gap-1 text-xs font-bold text-ultramarine hover:underline cursor-pointer"
              >
                {copiedId === msg.employee_id ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy text
                  </>
                )}
              </button>
            </div>
            <pre className="text-xs whitespace-pre-wrap font-sans text-ink-muted">
              {msg.text}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
