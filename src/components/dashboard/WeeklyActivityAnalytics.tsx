"use client";

import { useApiData } from "@/lib/useApiData";
import { DataErrorBanner } from "@/components/DataErrorBanner";

type WeeklyPayload = {
  chart: Array<{ day: string; calls: number; whatsapp: number; meetings: number; followups: number }>;
  kpis: { callsMade: number; whatsappSent: number; meetingsHeld: number; followupsCompleted: number };
};

export function WeeklyActivityAnalytics() {
  const { data, loading, error } = useApiData<WeeklyPayload>("/api/analytics/weekly");

  const kpis = data?.kpis ?? null;
  const chart = data?.chart ?? [];

  return (
    <div className="glass-card overflow-hidden">
      <div className="p-5 border-b border-champagne/20 flex items-center justify-between">
        <h3 className="text-lg font-bold text-ink">Weekly Activity Analytics</h3>
        {error && (
          <span className="text-[10px] font-medium text-rose-400" title={error}>
            Live data unavailable
          </span>
        )}
      </div>
      <div className="p-5 space-y-5">
        {loading && !data && (
          <div className="p-6 text-center text-sm text-warm-slate/80">Loading activity…</div>
        )}
        {error && !data && (
          <DataErrorBanner
            message={error}
            hint="Run supabase/schema.sql in your Supabase SQL Editor once, then retry — or switch to Demo (Mock)."
          />
        )}
        {!loading && !error && (
          <>
            <div className="grid w-full min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="min-w-0 rounded-xl border border-champagne/20 bg-champagne-soft/60 p-3">
                <p className="truncate text-[10px] uppercase tracking-wider text-warm-slate/80">Calls</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-ink">{kpis?.callsMade ?? 0}</p>
              </div>
              <div className="min-w-0 rounded-xl border border-champagne/20 bg-champagne-soft/60 p-3">
                <p className="truncate text-[10px] uppercase tracking-wider text-warm-slate/80">WhatsApp</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-ink">{kpis?.whatsappSent ?? 0}</p>
              </div>
              <div className="min-w-0 rounded-xl border border-champagne/20 bg-champagne-soft/60 p-3">
                <p className="truncate text-[10px] uppercase tracking-wider text-warm-slate/80">Meetings</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-ink">{kpis?.meetingsHeld ?? 0}</p>
              </div>
              <div className="min-w-0 rounded-xl border border-champagne/20 bg-champagne-soft/60 p-3">
                <p className="truncate text-[10px] uppercase tracking-wider text-warm-slate/80">Follow-ups</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-ink">{kpis?.followupsCompleted ?? 0}</p>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-medium text-warm-slate/80 mb-3">
                Mon – Sun Activity (calls + WhatsApp + meetings + follow-ups)
              </p>
              {chart.length === 0 ? (
                <p className="p-4 text-center text-[12px] text-warm-slate/80">
                  No activity records yet — log an activity or run in Demo mode.
                </p>
              ) : (
                <div className="flex w-full min-w-0 items-end gap-2 overflow-x-auto pb-1 h-[140px]">
                  {chart.map((d) => {
                    const total = d.calls + d.whatsapp + d.meetings + d.followups;
                    const colorScale =
                      total > 150
                        ? "from-emerald-500 to-emerald-400"
                        : total > 100
                        ? "from-amber-500 to-amber-400"
                        : "from-rose-500 to-rose-400";
                    return (
                      <div key={d.day} className="flex flex-col items-center justify-end gap-1 h-full">
                        <div
                          className={`w-10 rounded-t-lg ${colorScale} transition-all duration-300`}
                          style={{ height: `${Math.min(100, (total / 180) * 100)}%` }}
                        />
                        <div className="text-[10px] font-semibold text-ink">{d.day}</div>
                        <div className="text-[10px] text-warm-slate/80">{total}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
