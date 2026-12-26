"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, ChevronDown, ChevronRight, Sparkles } from "lucide-react";
import { formatShortDate, type RescueOption, type Violation } from "@/lib/scheduler";
import type { CoverLineData } from "@/lib/data/types";

export interface GroupedProblem {
  key: string;
  severity: "hard" | "soft";
  code: Violation["code"];
  title: string;
  why: string;
  whatToDo: string;
  actionHref?: string;
  actionLabel?: string;
  brandId?: string;
  brandProcessId?: string;
  dates: string[];
  sampleViolation: Violation;
  fixes: RescueOption[];
}

export function groupViolations(
  data: CoverLineData,
  violations: Violation[],
  getFixes: (v: Violation) => RescueOption[]
): { mustFix: GroupedProblem[]; worthChecking: GroupedProblem[] } {
  const brandMap = new Map(data.brands.map((b) => [b.id, b]));
  const bpMap = new Map(data.brand_processes.map((bp) => [bp.id, bp]));
  const groups = new Map<string, Violation[]>();

  for (const v of violations) {
    const k = `${v.severity}::${v.code}::${v.brand_process_id ?? v.employee_id ?? "all"}`;
    const list = groups.get(k) ?? [];
    list.push(v);
    groups.set(k, list);
  }

  const mustFix: GroupedProblem[] = [];
  const worthChecking: GroupedProblem[] = [];

  for (const [key, list] of groups.entries()) {
    const first = list[0];
    const bp = first.brand_process_id ? bpMap.get(first.brand_process_id) : null;
    const brand = first.brand_id
      ? brandMap.get(first.brand_id)
      : bp
        ? brandMap.get(bp.brand_id)
        : null;
    const dates = [...new Set(list.map((v) => v.date).filter(Boolean) as string[])].sort();
    const label =
      brand && bp ? `${brand.name} ${bp.process}` : brand ? brand.name : "Schedule";

    let title = first.message;
    let why = "Check the schedule for these dates.";
    let whatToDo = "Open Roster to review and adjust.";
    let actionHref: string | undefined = "/roster";
    let actionLabel: string | undefined = "Open Roster";
    let fixes: RescueOption[] = [];

    switch (first.code) {
      case "GAP":
        title =
          dates.length > 1
            ? `${label} has nobody on ${dates.length} days`
            : `${label} has nobody on ${dates[0] ? formatShortDate(dates[0]) : "this day"}`;
        why = "Everyone assigned to this work is off or on approved leave.";
        whatToDo = "Pick a cover option below, or add a trained backup in Team and rules.";
        actionHref = "/team-and-rules";
        actionLabel = "Add backup in Team and rules";
        fixes = getFixes(first).slice(0, 3);
        break;
      case "UNDERSTAFFED":
        title =
          dates.length > 1
            ? `${label} is short on ${dates.length} days`
            : `${label} is short on ${dates[0] ? formatShortDate(dates[0]) : "this day"}`;
        why = "Fewer people are scheduled than the minimum needed.";
        whatToDo = "Assign one of the available people below, or adjust minimum staffing.";
        actionHref = "/team-and-rules";
        actionLabel = "Edit staffing rules";
        fixes = getFixes(first).slice(0, 3);
        break;
      case "NO_REST":
        title =
          dates.length > 1
            ? `${first.message.split(" is scheduled")[0]} works more than 6 days in a row (${dates.length} dates)`
            : first.message;
        why = "No one may work more than 6 days in a row without a rest day.";
        whatToDo = "Give them a weekly off in Roster or check locked working days.";
        actionHref = "/roster";
        actionLabel = "Give a rest day in Roster";
        break;
      case "OFFS_SHORT":
        title =
          dates.length > 1
            ? `${first.message.split(" has ")[0]} is short on weekly offs (${dates.length} weeks)`
            : first.message;
        why = "They have fewer weekly offs than required in a full Monday–Sunday week.";
        whatToDo = "Add a weekly off day in Roster or approve comp-off work.";
        actionHref = "/roster";
        actionLabel = "Add weekly off in Roster";
        break;
      case "ON_LEAVE":
        title = first.message;
        why = "A duty is still assigned on a holiday, weekly off, leave, or comp-off day.";
        whatToDo = "Open Roster and move that work to someone who is working.";
        actionHref = "/roster";
        actionLabel = "Move duty in Roster";
        break;
      case "OVER_CAPACITY":
        title = first.message;
        why = "Total assigned hours exceed this person's daily capacity.";
        whatToDo = "Remove or move a duty in Roster so hours fit inside their day.";
        actionHref = "/roster";
        actionLabel = "Reduce hours in Roster";
        break;
      case "SHIFT_MISMATCH":
        title = first.message;
        why = "This person's shift hours do not cover the brand's service window.";
        whatToDo = "Move the duty in Roster or update shift hours in Team and rules.";
        actionHref = "/team-and-rules";
        actionLabel = "Update shifts";
        break;
      case "NO_SKILL":
        title = first.message;
        why = "This person does not have the skill needed for that process.";
        whatToDo = "Move the duty in Roster or update their skills in Team and rules.";
        actionHref = "/team-and-rules";
        actionLabel = "Update skills";
        break;
      case "PREFERRED_OFF_MISSED":
        title =
          dates.length > 1
            ? `Preferred off day missed in ${dates.length} weeks`
            : first.message;
        why = "Client coverage came ahead of preferred off days.";
        whatToDo = "No action needed unless you want to swap a day in Roster.";
        break;
      case "UNEVEN_SUNDAY_HOLIDAY_WORK":
        title = first.message;
        why = "One person ended up covering more Sundays or holidays.";
        whatToDo = "Swap a Sunday or holiday duty in Roster to balance it.";
        break;
      case "BACKUP_CHANGED_OFTEN":
        title = first.message;
        why = "Several different backups stepped in this month.";
        whatToDo = "Assign one regular backup in Team and rules.";
        actionHref = "/team-and-rules";
        actionLabel = "Set primary backup";
        break;
    }

    const item: GroupedProblem = {
      key,
      severity: first.severity,
      code: first.code,
      title,
      why,
      whatToDo,
      actionHref,
      actionLabel,
      brandId: brand?.id,
      brandProcessId: bp?.id,
      dates,
      sampleViolation: first,
      fixes,
    };

    if (first.severity === "hard") mustFix.push(item);
    else worthChecking.push(item);
  }

  mustFix.sort((a, b) => b.dates.length - a.dates.length);
  return { mustFix, worthChecking };
}

export function ProblemsList({
  mustFix,
  worthChecking,
  applyingFix,
  onApplyFix,
}: {
  mustFix: GroupedProblem[];
  worthChecking: GroupedProblem[];
  applyingFix: string | null;
  onApplyFix: (opt: RescueOption) => void;
}) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  function renderCard(item: GroupedProblem) {
    const isOpen = expandedKey === item.key;
    const isHard = item.severity === "hard";
    return (
      <div
        key={item.key}
        className={`rounded-xl border transition-all duration-200 shadow-soft ${
          isOpen
            ? isHard
              ? "bg-sheet border-raspberry/60 md:col-span-2"
              : "bg-sheet border-marigold/70 md:col-span-2"
            : "bg-sheet border-line hover:border-ink/30 hover:-translate-y-0.5"
        }`}
      >
        <button
          type="button"
          onClick={() => setExpandedKey(isOpen ? null : item.key)}
          className="w-full p-4 flex items-start justify-between gap-3 text-left cursor-pointer"
          aria-expanded={isOpen}
        >
          <div className="flex items-start gap-3 min-w-0">
            <span
              className={`mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0 ${
                isHard
                  ? "bg-raspberry/15 text-raspberry"
                  : "bg-marigold/20 text-ink"
              }`}
            >
              {isOpen ? (
                <ChevronDown className="w-4 h-4" />
              ) : isHard ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink leading-snug">
                {item.title}
              </div>
              <div className="text-xs text-ink-muted mt-1 line-clamp-1">
                {item.why}
              </div>
            </div>
          </div>

          <span
            className={`text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full shrink-0 whitespace-nowrap ${
              isHard
                ? "bg-[#FBEAEA] text-raspberry"
                : "bg-marigold/20 text-ink"
            }`}
          >
            {item.fixes.length > 0
              ? `${item.fixes.length} fix${item.fixes.length === 1 ? "" : "es"}`
              : item.dates.length > 1
                ? `${item.dates.length} days`
                : item.dates[0]
                  ? formatShortDate(item.dates[0])
                  : "Review"}
          </span>
        </button>

        {isOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-line/70 space-y-3 text-xs animate-fade-up">
            <div className="grid sm:grid-cols-2 gap-3 bg-mist/60 rounded-lg p-3">
              <div>
                <span className="font-bold text-ink uppercase tracking-wide text-[10px]">
                  Why it happened
                </span>
                <p className="text-ink-muted mt-0.5">{item.why}</p>
              </div>
              <div>
                <span className="font-bold text-ink uppercase tracking-wide text-[10px]">
                  Next step
                </span>
                <p className="text-ink-muted mt-0.5">{item.whatToDo}</p>
              </div>
            </div>

            {item.dates.length > 0 && (
              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-ink-muted font-semibold mr-1">Dates:</span>
                {item.dates.slice(0, 10).map((d) => (
                  <span
                    key={d}
                    className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-mist border border-line text-ink"
                  >
                    {formatShortDate(d)}
                  </span>
                ))}
                {item.dates.length > 10 && (
                  <span className="text-ink-muted">+{item.dates.length - 10} more</span>
                )}
              </div>
            )}

            {item.fixes.length > 0 && (
              <div className="grid sm:grid-cols-3 gap-2.5 pt-1">
                {item.fixes.map((fix) => (
                  <div
                    key={fix.id}
                    className="p-3 rounded-lg border border-line bg-mist/40 space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="font-semibold text-ink">{fix.title}</div>
                      <div className="text-ink-muted mt-1">{fix.side_effects}</div>
                    </div>
                    <button
                      type="button"
                      disabled={applyingFix === fix.id}
                      onClick={() => onApplyFix(fix)}
                      className="h-8 px-3 rounded-full bg-ultramarine text-white font-semibold cursor-pointer disabled:opacity-50 self-start transition-transform hover:-translate-y-0.5"
                    >
                      {applyingFix === fix.id ? "Applying..." : "Apply fix"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {item.fixes.length === 0 && item.actionHref && item.actionLabel && (
              <Link
                href={item.actionHref}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-ultramarine/10 text-ultramarine font-semibold hover:bg-ultramarine/20 transition-colors"
              >
                {item.actionLabel} →
              </Link>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display font-semibold text-lg text-ink flex items-center gap-2">
            {mustFix.length === 0 ? (
              <Sparkles className="w-4 h-4 text-ultramarine" />
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-raspberry pulse-gap" />
            )}
            Must fix ({mustFix.length})
          </h2>
          {mustFix.length > 0 && (
            <span className="text-xs text-ink-muted">Click any card to open fixes</span>
          )}
        </div>

        {mustFix.length === 0 ? (
          <div className="bg-sheet border border-ultramarine/30 rounded-xl p-5 text-sm text-ultramarine font-medium shadow-soft">
            Everything looks continuous — no uncovered gaps left. Ready to publish.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">{mustFix.map(renderCard)}</div>
        )}
      </div>

      {worthChecking.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-display font-semibold text-base text-ink-muted px-1">
            Worth checking ({worthChecking.length})
          </h2>
          <div className="grid md:grid-cols-2 gap-3">{worthChecking.map(renderCard)}</div>
        </div>
      )}
    </div>
  );
}
