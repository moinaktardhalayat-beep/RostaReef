"use client";

import { useState } from "react";
import { Phone, Calendar, Loader2, Plus } from "lucide-react";
import { formatMoney, getStatusBadgeColor } from "@/lib/utils";
import { useApiData } from "@/lib/useApiData";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import type { Lead } from "@/types";

type TopLead = Lead & { score: number; reason: string };
type TopLeadPayload = { date: string; mode: "live" | "mock"; leads: TopLead[] };

const todayISO = () => new Date().toISOString().slice(0, 10);

export function Top5Leads({
  limit = 5,
  onLogActivity,
}: {
  limit?: number;
  onLogActivity: (leadId: string) => void;
}) {
  const [date, setDate] = useState<string>(todayISO());
  const { data, loading, error } = useApiData<TopLeadPayload>(`/api/leads/top5?date=${date}`);
  const hasLiveData = data?.mode === "live";
  const leads = (data?.leads ?? []).slice(0, limit);
  const selectedLeadId = leads[0]?.id ?? null;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5DDD0] bg-white/95 p-0 shadow-[0_1px_2px_rgba(27,36,44,0.04),0_10px_30px_-18px_rgba(27,36,44,0.18)] backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-champagne/20 p-5">
        <div>
          <h3 className="text-lg font-semibold text-ink">Top {limit} Leads</h3>
          <p className="mt-0.5 text-[11px] text-warm-slate/80">
            Ranked by deterministic score (intent + recency + follow-up + budget match)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-champagne/20 bg-champagne-soft/60 px-3 py-1.5">
            <Calendar size={14} className="text-warm-slate/80" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || todayISO())}
              className="bg-transparent text-sm text-ink outline-none"
              aria-label="Scoring date"
            />
          </div>
          <button
            onClick={() => onLogActivity(selectedLeadId)}
            className="flex items-center gap-2 rounded-lg border border-champagne/20 bg-champagne-soft/60 px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-champagne"
          >
            <Plus size={14} /> Log Activity
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center p-6 text-sm text-warm-slate/80">
          <Loader2 size={16} className="mr-2 animate-spin" /> Scoring for {date}…
        </div>
      )}

      {!loading && error && (
        <DataErrorBanner
          message={error}
          hint="Run supabase/schema.sql in your Supabase SQL Editor once, then retry — or switch to Demo (Mock) to preview sample data."
        />
      )}

      {!loading && !error && leads.length === 0 && (
        <div className="p-6 text-center text-sm text-warm-slate/80">
          {hasLiveData
            ? "No leads scored for this date yet — add a lead or log an activity."
            : "Live mode is returning no rows. Switch to Demo (Mock) to preview sample data, or check Supabase connectivity."}
        </div>
      )}

      {!loading && !error && leads.length > 0 && (
        <div className="space-y-3 p-5">
          {leads.map((lead, i) => {
            const score = lead.score ?? 0;
            const reason = lead.reason || lead.score_reason || "Active lead";
            return (
              <div
                key={lead.id}
                className="flex items-center gap-4 rounded-xl border border-champagne/20 bg-champagne-soft/60 p-4 transition-colors hover:border-champagne/50"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-sm font-bold text-amber-800">
                  #{i + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{lead.name}</span>
                    <span className={`whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-medium ${getStatusBadgeColor(lead.status)}`}>
                      {lead.status}
                    </span>
                  </div>
                  <div className="mb-1 flex items-center gap-1 text-[11px] text-warm-slate">
                    <span>{lead.phone && lead.phone !== "+0000000000" ? lead.phone : "Messenger only"}</span>
                    <span className="mx-1 text-warm-slate/60">•</span>
                    <span>{lead.preferred_language}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink">{reason}</p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-champagne/20 bg-ivory/95 text-lg font-bold tabular-nums text-ink">
                    {score}
                  </div>
                  <div className="ml-auto mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-[#EFEDE8]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        score >= 90
                          ? "bg-teal-soft"
                          : score >= 80
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      }`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                  <div className="mt-1 text-right text-[10px] text-warm-slate/80">
                    {typeof lead.budget_max_aed === "number" && lead.budget_max_aed > 0
                      ? formatMoney(lead.budget_max_aed)
                      : "—"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="border-t border-champagne/20 p-5 text-center">
        <Calendar size={12} className="mr-1 inline-block" />
        <span className="text-[10px] text-warm-slate/80">
          Scoring date: {data?.date ?? date} — defaults to today
        </span>
      </div>
    </div>
  );
}
