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

const AREA_COLORS = ["#0E4D54", "#0F766E", "#B89352", "#646D75", "#1B242C"];

type StatusDatum = { name: string; value: number };
type AreaDatum = { name: string; value: number };

/**
 * CRM Overview Snapshot — strictly live Supabase data (Live mode).
 * Shows lead status distribution and project counts by top area.
 */
export function CrmOverviewSnapshot() {
  const { data, loading, error } = useApiData<{ leads: Lead[]; projects: { community: string | null }[] }>(
    "/api/dashboard/overview"
  );

  const leads = data?.leads ?? [];
  const projects = data?.projects ?? [];

  const statusMap = new Map<string, number>();
  for (const lead of leads) statusMap.set(lead.status, (statusMap.get(lead.status) ?? 0) + 1);
  const statusData: StatusDatum[] = Array.from(statusMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const normalizeArea = (value: unknown): string => {
    if (typeof value === "string") return value.trim();
    if (value && typeof value === "object") {
      const area = value as Record<string, unknown>;
      const candidate = area.name ?? area.label ?? area.title;
      if (typeof candidate === "string") return candidate.trim();
    }
    return "";
  };

  const areaMap = new Map<string, number>();
  for (const project of projects) {
    // Each project row is `{ community }` from the overview route, but be
    // defensive: community may come back as a string or an object.
    const raw = (project as unknown as { community?: unknown }).community;
    const key = normalizeArea(raw);
    if (!key || key === "[object Object]") continue;
    areaMap.set(key, (areaMap.get(key) ?? 0) + 1);
  }
  const areaData: AreaDatum[] = Array.from(areaMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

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
          <h3 className="font-display text-lg font-semibold text-ink">Projects by Top Areas</h3>
          <span className="text-[10px] uppercase tracking-wider text-warm-slate/70">Live</span>
        </div>
        {loading && !data && (
          <div className="flex h-[170px] items-center justify-center text-[12px] text-warm-slate/80">
            Loading…
          </div>
        )}
        {error && !data && <DataErrorBanner message={error} />}
        {!loading && !error && areaData.length === 0 && (
          <div className="flex h-[170px] flex-col items-center justify-center gap-1 text-center">
            <p className="text-[12px] text-warm-slate/80">No projects yet</p>
            <p className="text-[11px] text-warm-slate/60">Add area data to populate this chart.</p>
          </div>
        )}
        {!loading && !error && areaData.length > 0 && (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart data={areaData} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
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
                {areaData.map((entry, index) => (
                  <Cell key={entry.name} fill={AREA_COLORS[index % AREA_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}