"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Lead } from "@/types";
import { scoreLead, LEAD_STATUSES } from "@/lib/utils";
import { formatMoney, getLanguageBadgeColor } from "@/lib/utils";
import { LeadDetailDrawer } from "./LeadDetailDrawer";

const STATUS_META: Record<string, { dot: string; pill: string }> = {
  New: { dot: "bg-warm-slate/50", pill: "bg-champagne-soft/50 text-ink border-champagne/20" },
  Contacted: { dot: "bg-amber-500", pill: "bg-amber-50 text-amber-900 border-amber-200" },
  Qualified: { dot: "bg-teal", pill: "bg-teal-soft text-teal border-teal/20" },
  "Viewing Booked": { dot: "bg-emerald", pill: "bg-emerald-soft text-emerald border-emerald/20" },
  Negotiation: { dot: "bg-rose-500", pill: "bg-rose-50 text-rose-800 border-rose-200" },
  "Closed Won": { dot: "bg-emerald", pill: "bg-emerald-soft text-emerald border-emerald/20" },
  "Closed Lost": { dot: "bg-warm-slate/50", pill: "bg-champagne-soft/50 text-warm-slate border-champagne/20" },
  Hot: { dot: "bg-rose-500", pill: "bg-rose-50 text-rose-700 border-rose-200" },
  "Meeting Set": { dot: "bg-emerald", pill: "bg-teal-soft text-emerald border-emerald-200" },
  "Follow-up Required": { dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800 border-amber-200" },
  "Call Made": { dot: "bg-sky-500", pill: "bg-sky-50 text-sky-700 border-sky-200" },
  Closed: { dot: "bg-emerald", pill: "bg-teal-50 text-teal-700 border-teal-200" },
  Lost: { dot: "bg-warm-slate/50", pill: "bg-champagne-soft/50 text-warm-slate/80 border-champagne/20" },
};

function formatBudget(min: number | null | undefined, max: number | null | undefined, currency?: string | null): string {
  if (typeof max === "number" && max > 0) return formatMoney(max, currency ?? null);
  if (typeof min === "number" && min > 0) return formatMoney(min, currency ?? null);
  return "—";
}

function ScoreBadge({ lead }: { lead: Lead }) {
  const scored = scoreLead(lead);
  const tierColor =
    scored.tier === "Hot"
      ? "border-teal/30 bg-teal-soft text-teal"
      : scored.tier === "Warm"
      ? "border-amber-300 bg-amber-50 text-amber-900"
      : "border-champagne/20 bg-champagne-soft/50 text-warm-slate";
  const barColor =
    scored.tier === "Hot"
      ? "bg-teal"
      : scored.tier === "Warm"
      ? "bg-amber-500"
      : "bg-warm-slate/50";
  const barWidth = Math.max(2, Math.min(100, scored.score));

  return (
    <div className="flex min-w-[120px] flex-col gap-1">
      <span
        className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-medium ${tierColor}`}
        title={scored.reason}
      >
        <span className="font-mono tabular-nums">{scored.score}</span>
        <span>{scored.tier}</span>
      </span>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-champagne-soft/70">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${barWidth}%` }} />
      </div>
      <span className="text-[10px] leading-tight text-warm-slate/80" title={scored.reason}>
        {scored.reason}
      </span>
    </div>
  );
}

function StatusSelect({
  leadId,
  status,
  onUpdated,
}: {
  leadId: string;
  status: string;
  onUpdated: (lead: Lead) => void;
}) {
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = STATUS_META[value] ?? STATUS_META.New;

  const updateStatus = async (next: string) => {
    const previous = value;
    setValue(next);
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = (await res.json().catch(() => ({}))) as { lead?: Lead; error?: string };
      if (!res.ok || !json.lead) {
        setValue(previous);
        setError(json?.error ?? `Status update failed (${res.status})`);
        return;
      }
      onUpdated(json.lead);
      setError(null);
    } catch {
      setValue(previous);
      setError("Status update failed (network error).");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        className="relative inline-flex items-center"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <select
          value={value}
          disabled={busy}
          onChange={(e) => void updateStatus(e.target.value)}
          aria-label={`Status for lead ${status}`}
          className={`w-full appearance-none rounded-lg border py-1 pl-2 pr-6 text-[11px] font-medium outline-none transition-colors disabled:opacity-60 ${meta.pill}`}
        >
          {LEAD_STATUSES.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
        <ChevronRight size={12} className="pointer-events-none absolute right-1.5 -rotate-90 text-current" />
      </div>
      {error && <span className="text-[10px] text-rose-600">{error}</span>}
    </div>
  );
}

export function LeadsTable({ leads }: { leads: Lead[] }) {
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, Lead>>({});

  const updateLead = (updated: Lead) => {
    setOverrides((prev) => ({ ...prev, [updated.id]: updated }));
  };

  const rows = leads.map((lead) => overrides[lead.id] ?? lead);
  const selectedLead = selectedLeadId
    ? rows.find((lead) => lead.id === selectedLeadId) ?? overrides[selectedLeadId] ?? null
    : null;

  const sortedLeads = [...rows].sort((a, b) => {
    const aScore = scoreLead(a).score;
    const bScore = scoreLead(b).score;
    if (bScore !== aScore) return bScore - aScore;
    return a.name.localeCompare(b.name);
  });

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-champagne/20 bg-ivory/95 shadow-brochure backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left border-collapse">
            <thead>
              <tr className="border-b border-champagne/20 bg-champagne-soft/60">
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Lead</th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Lang</th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Budget</th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Status</th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">AI Score</th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Source</th>
                <th className="px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-right text-warm-slate/80">Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedLeads.map((lead) => (
                <tr
                  key={lead.id}
                  className="cursor-pointer border-b border-champagne/20 transition-colors hover:bg-champagne-soft/60"
                  onClick={() => setSelectedLeadId(lead.id)}
                >
                  <td className="px-6 py-3.5">
                    <div className="text-sm font-medium text-ink">{lead.name}</div>
                    <div className="text-[11px] text-warm-slate/80">
                      {lead.phone && lead.phone !== "+0000000000" ? lead.phone : "Messenger only"}
                    </div>
                  </td>
                  <td className="px-6 py-3.5">
                    <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-1 text-[10px] font-medium ${getLanguageBadgeColor(lead.preferred_language)}`}>
                      {lead.preferred_language}
                    </span>
                  </td>
                  <td className="px-6 py-3.5">
                    <span className="font-mono text-sm tabular-nums text-ink">
                      {formatBudget(lead.budget_min_aed, lead.budget_max_aed)}
                    </span>
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusSelect
                      leadId={lead.id}
                      status={lead.status}
                      onUpdated={updateLead}
                    />
                  </td>
                  <td className="px-6 py-3.5">
                    <ScoreBadge lead={lead} />
                  </td>
                  <td className="px-6 py-3.5">
                    {lead.source === "Sarvam Voice" ? (
                      <span className="inline-flex items-center rounded-full border border-cyan/30 bg-cyan-soft px-2 py-1 text-[10px] font-medium text-cyan">
                        Sarvam Voice
                      </span>
                    ) : (
                      <span className="text-sm text-warm-slate">{lead.source}</span>
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <ChevronRight size={14} className="text-warm-slate/50 transition-colors group-hover:text-champagne" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-champagne/20 bg-champagne-soft/60 px-6 py-3">
          <p className="text-[11px] text-warm-slate/80">
            {sortedLeads.length} leads · {sortedLeads.filter((l) => l.status === "Hot").length} hot
          </p>
          <div className="flex items-center gap-2 text-[11px] text-warm-slate/80">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal" />
            <span>Supabase connected</span>
          </div>
        </div>
      </div>

      <LeadDetailDrawer
        open={selectedLead !== null}
        lead={selectedLead}
        onClose={() => setSelectedLeadId(null)}
        onUpdated={updateLead}
      />
    </>
  );
}
