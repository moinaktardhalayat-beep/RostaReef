"use client";

import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApiData } from "@/lib/useApiData";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import type { Lead } from "@/types";

const STATUS_COLORS: Record<string, string> = {
  New: "#646D75",
  Hot: "#0E4D54",
  "Call Made": "#0F766E",
  "Meeting Set": "#B89352",
  "Follow-up Required": "#B89352",
  Closed: "#0F766E",
  Lost: "#B4553F",
};

const SOURCE_COLORS: Record<string, string> = {
  Meta: "#0E4D54",
  Google: "#0F766E",
  Website: "#B89352",
  Social: "#646D75",
  "Sarvam Voice": "#1B242C",
};

type StatusDatum = { name: string; value: number };
type SourceDatum = { name: string; value: number };

function bucketSource(source: string | null | undefined): string {
  const s = (source ?? "").toLowerCase();
  if (!s) return "Website";
  if (s.includes("sarvam")) return "Sarvam Voice";
  if (s.includes("google")) return "Google";
  if (s.includes("meta") || s.includes("facebook")) return "Meta";
  if (s.includes("instagram") || s.includes("youtube") || s.includes("tiktok") || s.includes("social")) return "Social";
  if (s.includes("website") || s.includes("direct") || s.includes("manual") || s.includes("whatsapp") || s.includes("twilio")) return "Website";
  return "Website";
}

/**
 * CRM Overview Snapshot — strictly live Supabase data (Live mode).
 * Shows lead status distribution and lead counts by source.
 */
export function CrmOverviewSnapshot() {
  const { data, loading, error } = useApiData<{ leads: Lead[] }>(
    "/api/dashboard/overview"
  );

  const leads = data?.leads ?? [];

  const statusMap = new Map<string, number>();
  for (const lead of leads) statusMap.set(lead.status, (statusMap.get(lead.status) ?? 0) + 1);
  const statusData: StatusDatum[] = Array.from(statusMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const sourceMap = new Map<string, number>();
  for (const lead of leads) {
    const key = bucketSource((lead as unknown as { source?: string | null }).source);
    sourceMap.set(key, (sourceMap.get(key) ?? 0) + 1);
  }
  const sourceData: SourceDatum[] = Array.from(sourceMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const chartHeight = 170;

  return (
    <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="min-w-0 rounded-xl border border-[#E5DDD0] bg-white/95 p-4 shadow-[0_1px_2px_rgba(27,36,44,0.04),0_10px_30px_-18px_rgba(27,36,44,0.18)] lg:col-span-6">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-ink">Leads by Status</h3>
          <span className="text-[10px] uppercase tracking-wider text-warm-slate/70">Live</span>
        </div>
        {loading && !data && (
          <div className="flex h-[170px] items-center justify-center text-[12px] text-warm-slate/80">
            Loading…
          </div>
        )}
        {error && !data && <DataErrorBanner message={error} />}
        {!loading && !error && statusData.length === 0 && (
          <div className="flex h-[170px] flex-col items-center justify-center gap-1 text-center">
            <p className="text-[12px] text-warm-slate/80">No leads yet</p>
            <p className="text-[11px] text-warm-slate/60">Create a lead or run in Demo mode.</p>
          </div>
        )}
        {!loading && !error && statusData.length > 0 && (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <PieChart>
              <Pie
                data={statusData}
                dataKey="value"
                nameKey="name"
                innerRadius="52%"
                outerRadius="100%"
                paddingAngle={1}
                stroke="none"
              >
                {statusData.map((entry) => (
                  <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? "#646D75"} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #E5DDD0",
                  fontSize: 12,
                  background: "#FFFFFF",
                  color: "#1B242C",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
        {!loading && !error && statusData.length > 0 && (
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-warm-slate">
            {statusData.slice(0, 5).map((entry) => (
              <li key={entry.name} className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: STATUS_COLORS[entry.name] ?? "#646D75" }}
                />
                <span className="truncate">{entry.name}</span>
                <span className="ml-auto font-semibold tabular-nums text-ink">{entry.value}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="min-w-0 rounded-xl border border-[#E5DDD0] bg-white/95 p-4 shadow-[0_1px_2px_rgba(27,36,44,0.04),0_10px_30px_-18px_rgba(27,36,44,0.18)] lg:col-span-6">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-ink">Leads by Source</h3>
          <span className="text-[10px] uppercase tracking-wider text-warm-slate/70">Live</span>
        </div>
        {loading && !data && (
          <div className="flex h-[170px] items-center justify-center text-[12px] text-warm-slate/80">
            Loading…
          </div>
        )}
        {error && !data && <DataErrorBanner message={error} />}
        {!loading && !error && sourceData.length === 0 && (
          <div className="flex h-[170px] flex-col items-center justify-center gap-1 text-center">
            <p className="text-[12px] text-warm-slate/80">No leads yet</p>
            <p className="text-[11px] text-warm-slate/60">Create a lead or run in Demo mode.</p>
          </div>
        )}
        {!loading && !error && sourceData.length > 0 && (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart data={sourceData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="name"
                width={90}
                tick={{ fontSize: 11, fill: "#646D75" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #E5DDD0",
                  fontSize: 12,
                  background: "#FFFFFF",
                  color: "#1B242C",
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 4, 4]} maxBarSize={18}>
                {sourceData.map((entry) => (
                  <Cell key={entry.name} fill={SOURCE_COLORS[entry.name] ?? "#646D75"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}