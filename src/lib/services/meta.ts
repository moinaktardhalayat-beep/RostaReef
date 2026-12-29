export interface AdMetricRow {
  platform: "meta";
  campaign_name: string;
  spend_aed: number;
  impressions: number;
  clicks: number;
  leads_count: number;
  date: string; // YYYY-MM-DD
}

export interface MetaCampaignRow {
  platform: "meta";
  campaign_name: string;
  spend_aed: number;
  impressions: number;
  clicks: number;
  leads_count: number;
  date: string; // latest/all-time date bucket
  status?: string | null; // effective_status (ACTIVE/PAUSED/DRAFT/...)
  daily_budget?: number | null; // in major currency units (Meta minor units / 100)
  currency?: string | null;
}

export interface MetaClient {
  listAdMetrics: () => Promise<{ data: unknown[]; error: Error | null }>;
  syncAdMetrics: () => Promise<{
    data: MetaCampaignRow[];
    currency: string | null;
    error: Error | null;
    mode: "live" | "demo";
  }>;
}

const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
const META_AD_ACCOUNT_ID = process.env.META_AD_ACCOUNT_ID;
const META_API_VERSION = process.env.META_API_VERSION || "v21.0";

function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Extract lead count from Meta `actions` (lead or onsite_conversion.lead_grouped). */
function extractLeads(actions: unknown): number {
  if (!Array.isArray(actions)) return 0;
  let leads = 0;
  for (const action of actions) {
    if (!action || typeof action !== "object") continue;
    const a = action as Record<string, unknown>;
    const type = String(a.action_type ?? "");
    if (type === "lead" || type === "onsite_conversion.lead_grouped") {
      leads += num(a.value);
    }
  }
  return leads;
}

/** Fetch the account currency (e.g., INR / AED). Returns null if Meta doesn't provide it. */
async function fetchAccountCurrency(): Promise<string | null> {
  if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) return null;
  try {
    const version = META_API_VERSION || "v21.0";
    const res = await fetch(`https://graph.facebook.com/${version}/${META_AD_ACCOUNT_ID}?fields=currency`, {
      headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { currency?: string };
    return json?.currency ?? null;
  } catch {
    return null;
  }
}

/** Fetch all campaigns (id, name, effective_status, daily_budget). */
async function fetchCampaigns(): Promise<
  Array<{ id: string; name: string; effective_status?: string; daily_budget?: number }>
> {
  if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) return [];
  try {
    const version = META_API_VERSION || "v21.0";
    const params = new URLSearchParams({
      fields: "id,name,status,effective_status,objective,daily_budget,created_time",
      limit: "50",
    });
    const res = await fetch(
      `https://graph.facebook.com/${version}/${META_AD_ACCOUNT_ID}/campaigns?${params.toString()}`,
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` }, cache: "no-store" }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    const list = Array.isArray(json)
      ? json
      : Array.isArray((json as { data?: unknown }).data)
      ? (json as { data: unknown[] }).data
      : [];
    return (list as Record<string, unknown>[]).map((c) => ({
      id: String(c.id ?? ""),
      name: String(c.name ?? "Unnamed campaign"),
      effective_status: (c.effective_status ?? c.status) as string | undefined,
      // Meta returns budgets in minor units (e.g., cents) -> divide by 100.
      daily_budget: c.daily_budget != null ? num(c.daily_budget) / 100 : undefined,
    }));
  } catch {
    return [];
  }
}

/** Fetch all-time insights (date_preset=maximum) at campaign level. */
async function fetchInsights(): Promise<Record<string, unknown>[]> {
  if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) return [];
  try {
    const version = META_API_VERSION || "v21.0";
    const params = new URLSearchParams({
      fields: "campaign_id,campaign_name,spend,impressions,clicks,actions,date_start",
      level: "campaign",
      date_preset: "maximum",
      limit: "100",
    });
    const res = await fetch(
      `https://graph.facebook.com/${version}/${META_AD_ACCOUNT_ID}/insights?${params.toString()}`,
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` }, cache: "no-store" }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    return Array.isArray(json)
      ? (json as Record<string, unknown>[])
      : Array.isArray((json as { data?: unknown }).data)
      ? ((json as { data: Record<string, unknown>[] }).data)
      : [];
  } catch {
    return [];
  }
}

/**
 * Sync all campaigns with their all-time insights. Returns one row per campaign
 * (date = latest insight date_start, or "all-time"). Draft/Off campaigns with no
 * delivery default to 0 spend/impressions/clicks/leads. Requires META_ACCESS_TOKEN
 * and META_AD_ACCOUNT_ID; returns mode "demo" when misconfigured/erroring.
 */
export async function syncMetaAdMetrics(): Promise<{
  data: MetaCampaignRow[];
  currency: string | null;
  error: Error | null;
  mode: "live" | "demo";
}> {
  if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) {
    return { data: [], currency: null, error: null, mode: "demo" };
  }
  try {
    const [currency, campaigns, insights] = await Promise.all([
      fetchAccountCurrency(),
      fetchCampaigns(),
      fetchInsights(),
    ]);

    // Strict: Meta must return the account currency; never default to a currency.
    if (!currency) {
      return {
        data: [],
        currency: null,
        error: new Error("Meta did not return an account currency (fields=currency)"),
        mode: "demo",
      };
    }

    // Index insights by campaign_id, summing spend/impressions/clicks/leads across dates.
    const byCampaign = new Map<
      string,
      { spend: number; impressions: number; clicks: number; leads: number; latestDate: string | null }
    >();
    for (const row of insights) {
      const campaignId = String(row.campaign_id ?? "");
      const dateStart = typeof row.date_start === "string" ? row.date_start.slice(0, 10) : null;
      const agg = byCampaign.get(campaignId) ?? {
        spend: 0,
        impressions: 0,
        clicks: 0,
        leads: 0,
        latestDate: null as string | null,
      };
      agg.spend += num(row.spend);
      agg.impressions += num(row.impressions);
      agg.clicks += num(row.clicks);
      agg.leads += extractLeads(row.actions);
      if (dateStart && (!agg.latestDate || dateStart > agg.latestDate)) agg.latestDate = dateStart;
      byCampaign.set(campaignId, agg);
    }

    const rows: MetaCampaignRow[] = campaigns.map((c) => {
      const agg = byCampaign.get(c.id) ?? {
        spend: 0,
        impressions: 0,
        clicks: 0,
        leads: 0,
        latestDate: null,
      };
      return {
        platform: "meta",
        campaign_name: c.name,
        spend_aed: Math.round(agg.spend),
        impressions: Math.round(agg.impressions),
        clicks: Math.round(agg.clicks),
        leads_count: Math.round(agg.leads),
        date: agg.latestDate ?? "1970-01-01",
        status: c.effective_status ?? null,
        daily_budget: c.daily_budget ?? null,
        currency,
      };
    });

    // Include insights whose campaign_id isn't in the campaigns list (orphan rows).
    const campaignIds = new Set(campaigns.map((c) => c.id));
    byCampaign.forEach((agg, campaignId) => {
      if (campaignIds.has(campaignId)) return;
      const insightName = insights.find((r) => String(r.campaign_id) === campaignId)?.campaign_name;
      rows.push({
        platform: "meta",
        campaign_name: String(insightName ?? `Campaign ${campaignId}`),
        spend_aed: Math.round(agg.spend),
        impressions: Math.round(agg.impressions),
        clicks: Math.round(agg.clicks),
        leads_count: Math.round(agg.leads),
        date: agg.latestDate ?? "1970-01-01",
        status: null,
        daily_budget: null,
        currency,
      });
    });

    return { data: rows, currency, error: null, mode: "live" };
  } catch (err) {
    return { data: [], currency: null, error: err instanceof Error ? err : new Error("Meta fetch failed"), mode: "demo" };
  }
}

export function getMetaClient(): MetaClient | null {
  if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) {
    return null;
  }
  return {
    listAdMetrics: async () => {
      const r = await syncMetaAdMetrics();
      return { data: r.data, error: r.error };
    },
    syncAdMetrics: async () => syncMetaAdMetrics(),
  };
}

export const meta: MetaClient | null = getMetaClient();
