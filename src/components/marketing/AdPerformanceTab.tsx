"use client";

import { useState } from "react";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Legend, Tooltip } from "recharts";
import { Loader2, RefreshCw, Radio } from "lucide-react";
import { useApiData } from "@/lib/useApiData";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import { useIntegrationStatus } from "@/lib/useIntegrationStatus";
import { formatMoney } from "@/lib/utils";
import type { AdMetricDaily } from "@/types";

type AdMetricsPayload = { metrics: AdMetricDaily[]; mode: "live" | "mock" };
type SyncResult = { mode: "live" | "mock"; synced: number; message?: string };

const CHART_COLORS = {
  spend: "#B08D57",
  leads: "#111827",
  axis: "#64748B",
  grid: "#E6E2DA",
};

export function AdPerformanceTab() {
  const { data, loading, error, refetch } = useApiData<AdMetricsPayload>("/api/analytics/ad-metrics");
  const metrics = data?.metrics ?? [];
  const { status } = useIntegrationStatus();
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);

  // Live when the Meta access token is configured OR (live mode and real rows exist).
  const live = Boolean(status?.META_ACCESS_TOKEN) || (data?.mode === "live" && metrics.length > 0);

  // Exclude placeholder dates (no insights / fallback noise) from the chart.
  const chartMetrics = metrics.filter((m) => m.date !== "1970-01-01");

  // Group spend/leads by each row's own currency so we never sum incompatible currencies.
  const byCurrency = new Map<string, { spend: number; leads: number }>();
  for (const m of metrics) {
    const cur = m.currency || "—";
    const agg = byCurrency.get(cur) ?? { spend: 0, leads: 0 };
    agg.spend += m.spend_aed;
    agg.leads += m.leads_count;
    byCurrency.set(cur, agg);
  }
  const currencyEntries = Array.from(byCurrency.entries());
  const primaryCurrency = currencyEntries[0]?.[0] ?? "—";
  const multiCurrency = currencyEntries.length > 1;

  // KPI totals: per-currency when mixed; single-currency summed otherwise.
  const totalSpend = currencyEntries
    .map(([cur, v]) => formatMoney(v.spend, cur))
    .join(" + ");
  const totalLeads = metrics.reduce((s, d) => s + d.leads_count, 0);
  const cpl = currencyEntries[0]
    ? currencyEntries[0][1].leads > 0
      ? `${currencyEntries[0][0]} ${(currencyEntries[0][1].spend / currencyEntries[0][1].leads).toFixed(2)}`
      : "—"
    : "—";

  // Chart data: drop the 1970-01-01 placeholder and label series with the currency.
  const chartData = chartMetrics.map((m) => ({
    date: m.date,
    spend: m.spend_aed,
    leads: m.leads_count,
    currency: m.currency ?? primaryCurrency,
  }));
  const chartCurrency = chartData[0]?.currency ?? primaryCurrency;

  const syncNow = async () => {
    setSyncing(true);
    setResult(null);
    try {
      const res = await fetch("/api/sync/meta", { method: "POST" });
      const data = (await res.json()) as SyncResult;
      setResult(data);
      refetch();
    } catch {
      setResult({ mode: "mock", synced: 0, message: "Sync failed — check server logs." });
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-champagne/20 bg-ivory/95 p-8 text-sm text-warm-slate/80">
        Loading ad performance…
      </div>
    );
  }
  if (error && metrics.length === 0) {
    return (
      <DataErrorBanner
        message={error}
        hint="Run supabase/schema.sql in your Supabase SQL Editor once, then retry — or switch to Demo (Mock) to preview sample ad data."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + sync controls */}
      <div className="flex flex-col gap-3 justify-between md:flex-row md:items-center">
        <div>
          <h3 className="text-lg font-semibold text-ink">Ad Performance</h3>
          <p className="mt-0.5 text-[11px] text-warm-slate/80">Meta spend, leads &amp; CPL (last 30 days)</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-[11px] font-medium ${
              live
                ? "border-emerald-300 bg-teal-soft text-emerald"
                : "border-champagne/20 bg-champagne-soft/60 text-warm-slate/80"
            }`}
          >
            <Radio size={12} className={live ? "animate-pulse" : ""} />
            {live ? "Live" : "Demo"}
          </span>
          <button
            onClick={syncNow}
            disabled={syncing}
            className="flex items-center gap-2 rounded-xl bg-teal px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:opacity-50"
          >
            {syncing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {syncing ? "Syncing…" : "Sync Now"}
          </button>
        </div>
      </div>

      {result && (
        <div
          className={`rounded-xl border p-3 text-sm ${
            result.mode === "live"
              ? "border-emerald-200 bg-teal-soft text-emerald-800"
              : "border-champagne/20 bg-champagne-soft/60 text-warm-slate"
          }`}
        >
          <span className="font-medium">{result.mode === "live" ? "Live sync ✓" : "Demo mode"}:</span>{" "}
          {result.message ?? ""}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Total Spend</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
            {multiCurrency ? totalSpend : formatMoney(metrics.reduce((s, d) => s + d.spend_aed, 0), primaryCurrency)}
          </p>
        </div>
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Total Leads</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalLeads}</p>
        </div>
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">CPL</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{cpl}</p>
        </div>
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">ROAS</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">—</p>
        </div>
      </div>

      {/* Recharts Combined Bar */}
      <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-6 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
        <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-warm-slate/80">
          Spend vs Leads ({chartCurrency})
        </div>
        <ResponsiveContainer width="100%" height={380}>
          <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="date"
              stroke={CHART_COLORS.axis}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: CHART_COLORS.axis }}
            />
            <YAxis
              stroke={CHART_COLORS.axis}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: CHART_COLORS.axis }}
            />
            <Legend
              verticalAlign="top"
              align="right"
              wrapperStyle={{ fontSize: 11, color: "#18181B" }}
            />
            <Tooltip
              contentStyle={{
                background: "#FFFFFF",
                border: "1px solid #E6E2DA",
                borderRadius: 12,
                boxShadow: "0 4px 12px rgba(24,24,27,0.08)",
                fontSize: 12,
              }}
              labelStyle={{ color: "#18181B", fontWeight: 600 }}
            />
            <Bar dataKey="spend" name={`Spend (${chartCurrency})`} fill={CHART_COLORS.spend} radius={[4, 4, 0, 0]} opacity={0.9} />
            <Bar dataKey="leads" name="Leads" fill={CHART_COLORS.leads} radius={[4, 4, 0, 0]} opacity={0.85} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Campaign breakdown table */}
      <div className="overflow-hidden rounded-2xl border border-champagne/20 bg-ivory/95 shadow-brochure backdrop-blur-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-champagne/20 bg-champagne-soft/60">
              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Campaign</th>
              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Status</th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Currency</th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Platform</th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Spend</th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">Leads</th>
              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.1em] text-warm-slate/80">CPL</th>
            </tr>
          </thead>
          <tbody>
            {metrics.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-warm-slate/80">
                  No ad metrics in this data mode.
                </td>
              </tr>
            )}
            {metrics.map((m) => (
              <tr key={m.id} className="border-b border-champagne/20 transition-colors hover:bg-champagne-soft/60">
                <td className="px-4 py-3 text-sm text-ink">{m.campaign_name}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      m.status === "ACTIVE"
                        ? "border-emerald-200 bg-teal-soft text-emerald"
                        : m.status === "PAUSED"
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : m.status === "DRAFT"
                        ? "border-champagne/20 bg-champagne-soft/50 text-warm-slate"
                        : m.status === "ERROR" || m.status === "PENDING_REVIEW"
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : "border-champagne/20 bg-champagne-soft/60 text-warm-slate/80"
                    }`}
                  >
                    {m.status ?? "—"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-warm-slate">{m.currency ?? "—"}</td>
                <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-warm-slate">{m.platform}</td>
                <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-ink">
                  {formatMoney(m.spend_aed, m.currency)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-ink">{m.leads_count}</td>
                <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-ink">
                  {m.leads_count > 0 ? (m.spend_aed / m.leads_count).toFixed(2) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
