#!/usr/bin/env node
/**
 * One-time historical backfill for the Dubai RE AI CRM.
 *
 * Usage:
 *   node scripts/backfill.mjs meta
 *   node scripts/backfill.mjs all
 *   node scripts/backfill.mjs meta --force   # re-run even if already synced
 *
 * Reads .env.local (Node 18+/20+, no extra deps), writes to Supabase via the
 * REST API with the service-role key, and records last_sync in public.sync_state.
 * Never prints secret values.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ---------------------------------------------------------------------------
// Minimal .env.local parser (no dependencies)
// ---------------------------------------------------------------------------
function loadEnvLocal(file = resolve(process.cwd(), ".env.local")) {
  let out = {};
  try {
    const txt = readFileSync(file, "utf8");
    for (const raw of txt.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      out[key] = val;
    }
  } catch {
    // .env.local optional; fall back to process.env
  }
  return { ...out, ...process.env };
}

const env = loadEnvLocal();

const SUPABASE_URL = (env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const META_ACCESS_TOKEN = env.META_ACCESS_TOKEN ?? "";
const META_AD_ACCOUNT_ID = env.META_AD_ACCOUNT_ID ?? "";
const META_API_VERSION = env.META_API_VERSION || "v21.0";
const META_LEADS_API_VERSION = env.META_API_VERSION || "v25.0";

const args = process.argv.slice(2);
const target = (args.find((a) => !a.startsWith("--")) ?? "all").toLowerCase();
const force = args.includes("--force");

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Supabase REST helpers
// ---------------------------------------------------------------------------
const sbHeaders = {
  apikey: SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json",
};

async function sbGet(table, query = "") {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, { headers: sbHeaders });
  if (!res.ok) throw new Error(`Supabase GET ${table} failed: ${res.status}`);
  return res.json();
}

async function sbUpsert(table, rows, onConflict) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: "POST",
      headers: {
        ...sbHeaders,
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify((() => {
      const list = Array.isArray(rows) ? rows : [rows];
      const keys = [...new Set(list.flatMap((r) => Object.keys(r)))];
      return list.map((r) => Object.fromEntries(keys.map((k) => [k, r[k] === undefined ? null : r[k]])));
    })()),
    }
  );
  if (!res.ok) throw new Error(`Supabase UPSERT ${table} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function getSyncState(provider) {
  try {
    const rows = await sbGet("sync_state", `select=*,last_synced_at,last_sync_type&provider=eq.${provider}&limit=1`);
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  } catch {
    return null;
  }
}

async function setSyncState(provider, syncType) {
  const row = { provider, last_sync_type: syncType, last_synced_at: new Date().toISOString() };
  await sbUpsert("sync_state", [row], "provider");
}

// ---------------------------------------------------------------------------
// Meta backfill
// ---------------------------------------------------------------------------
async function metaFetch(path, params) {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${path}?${new URLSearchParams(params).toString()}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Meta API ${path} responded ${res.status}`);
  return res.json();
}

async function backfillMeta() {
  if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) throw new Error("META_ACCESS_TOKEN / META_AD_ACCOUNT_ID are not set in .env.local.");

  const account = await metaFetch(`${META_AD_ACCOUNT_ID}`, { fields: "currency" });
  const currency = account?.currency ?? null;
  if (!currency) {
    throw new Error("Meta did not return an account currency (fields=currency)");
  }

  const campaigns = await metaFetch(`${META_AD_ACCOUNT_ID}/campaigns`, {
    fields: "id,name,status,effective_status,objective,daily_budget,created_time,start_time,updated_time",
    limit: "100",
  });
  const campaignList = campaigns?.data ?? [];

  const insights = await metaFetch(`${META_AD_ACCOUNT_ID}/insights`, {
    fields: "campaign_id,campaign_name,spend,impressions,clicks,actions,date_start",
    level: "campaign",
    date_preset: "maximum",
    time_increment: "1",
    limit: "200",
  });
  const insightRows = insights?.data ?? [];

  const num = (v) => (typeof v === "number" ? v : Number(v) || 0);
  const extractLeads = (actions) => {
    if (!Array.isArray(actions)) return 0;
    return actions.reduce((sum, a) => {
      const t = a?.action_type;
      if (t === "lead" || t === "onsite_conversion.lead_grouped") return sum + num(a.value);
      return sum;
    }, 0);
  };

  const byCampaign = new Map();
  for (const row of insightRows) {
    const id = String(row.campaign_id ?? "");
    const agg = byCampaign.get(id) ?? { spend: 0, impressions: 0, clicks: 0, leads: 0, latest: null };
    agg.spend += num(row.spend);
    agg.impressions += num(row.impressions);
    agg.clicks += num(row.clicks);
    agg.leads += extractLeads(row.actions);
    const d = typeof row.date_start === "string" ? row.date_start.slice(0, 10) : null;
    if (d && (!agg.latest || d > agg.latest)) agg.latest = d;
    byCampaign.set(id, agg);
  }

  const rows = campaignList.map((c) => {
    const agg = byCampaign.get(String(c.id)) ?? { spend: 0, impressions: 0, clicks: 0, leads: 0, latest: null };
    // Fall back to the campaign's own timestamps when there is no insights date (no 1970 placeholder).
    const fallbackDate =
      c.start_time ?? c.updated_time ?? c.created_time ?? null;
    const date =
      agg.latest ??
      (typeof fallbackDate === "string" ? fallbackDate.slice(0, 10) : null) ??
      new Date().toISOString().slice(0, 10);
    return {
      platform: "meta",
      campaign_name: c.name ?? "Unnamed campaign",
      spend_aed: Math.round(agg.spend * 100) / 100,
      impressions: Math.round(agg.impressions),
      clicks: Math.round(agg.clicks),
      leads_count: Math.round(agg.leads),
      date,
      status: c.effective_status ?? c.status ?? null,
      currency,
    };
  });

  if (rows.length > 0) {
    // Upsert per platform+campaign_name+date; fall back to campaign_name+date if date is 1970.
    await sbUpsert("ad_metrics_daily", rows, "platform,campaign_name,date");
  }
  await setSyncState("meta", "full_backfill");
  console.log(`Backfilled ad_metrics_daily: ${rows.length} campaign(s) (${currency}).`);
}

// ---------------------------------------------------------------------------
// Meta leads (Messenger conversations + Instant Form leads) backfill
// ---------------------------------------------------------------------------
const META_LEADS_VERSION = env.META_API_VERSION || "v25.0";

async function metaLeadsFetch(path, params, version = META_LEADS_VERSION, token = META_ACCESS_TOKEN) {
  const url = `https://graph.facebook.com/${version}/${path}?${new URLSearchParams(params).toString()}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) { const body = await res.text().catch(() => ""); throw new Error(`Meta leads API ${path} responded ${res.status}: ${body.slice(0, 300)}`); }
  return res.json();
}

// Map a raw language to the leads.preferred_language CHECK enum.
function mapLanguage(raw) {
  const l = String(raw ?? "").toLowerCase();
  if (l.includes("hindi")) return "Hindi";
  if (l.includes("kannada")) return "Kannada";
  if (l.includes("gujarati")) return "Gujarati";
  if (l.includes("english")) return "English";
  return "Other";
}

// Map a lead's "source" to a plain text value (leads.source has NO CHECK constraint).
function metaSource(pageName) {
  return pageName ? `Meta Messenger (${pageName})` : "Meta Messenger";
}

// Never persist placeholder *@facebook.com addresses as email.
function isRealEmail(email) {
  if (!email || typeof email !== "string") return null;
  const e = email.trim();
  if (!e.includes("@") || e.endsWith("@facebook.com")) return null;
  return e;
}

async function backfillMetaLeads() {
  if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) {
    throw new Error("META_ACCESS_TOKEN / META_AD_ACCOUNT_ID are not set in .env.local.");
  }

  // 1) Discover Pages the token can manage.
  let pageList = [];
  try {
    const pagesRes = await metaLeadsFetch("me/accounts", { fields: "id,name,access_token" });
    const accts = pagesRes?.data ?? pagesRes ?? [];
    pageList = (Array.isArray(accts) ? accts : []).filter((a) => a && a.id).map((a) => ({ id: String(a.id), name: a.name ?? "", accessToken: a.access_token || META_ACCESS_TOKEN }));
  } catch (err) {
    console.warn(`  Could not list pages: ${err instanceof Error ? err.message : err}`);
  }

  const rows = [];
  for (const page of pageList) {
    const pageId = page.id;
    const pageName = page.name ?? "Meta Page";
    const pageToken = page.accessToken || META_ACCESS_TOKEN;

    // (a) Messenger conversations
    try {
      const conv = await metaLeadsFetch(
        `${pageId}/conversations`,
        {
          platform: "messenger",
          fields: "id,updated_time,participants,messages.limit(5){message,from,created_time}",
        },
        META_LEADS_VERSION,
        pageToken
      );
      const convs = conv?.data ?? conv ?? [];
      for (const c of convs) {
        if (!c || !c.id) continue;
        // Pick the participant that is not the page (the lead).
        const participants = c.participants?.data ?? c.participants ?? [];
        const leadParticipant =
          (Array.isArray(participants) ? participants.find((p) => String(p.id) !== String(pageId)) : null) ??
          participants[0] ??
          null;
        const leadName =
          leadParticipant?.name ??
          leadParticipant?.id ??
          c.from?.name ??
          "Meta Messenger Lead";
        // Latest incoming message snippet
        const msgs = c.messages?.data ?? c.messages ?? [];
        const latestIncoming =
          [...msgs].reverse().find((m) => m?.from?.id !== String(pageId)) ?? msgs[msgs.length - 1] ?? null;
        const snippet =
          (typeof latestIncoming?.message === "string" ? latestIncoming.message : null) ??
          (typeof c.message === "string" ? c.message : null) ??
          "";
        const convDate = c.updated_time ?? c.created_time ?? null;
        const notes = [
          pageName ? `Page: ${pageName}` : null,
          convDate ? `Conversation date: ${convDate}` : null,
          snippet ? `Latest message: ${snippet.slice(0, 500)}` : null,
        ]
          .filter(Boolean)
          .join(" | ");

        rows.push({
          external_id: `meta_msg_${c.id}`,
          name: leadName,
          phone: "+0000000000", // Messenger has no phone; NOT NULL sentinel (not an email)
          email: null, // never placeholder *@facebook.com
          preferred_language: "Other",
          buyer_type: "End-User",
          property_focus: "Inbound",
          status: "New",
          lead_score: 0,
          source: metaSource(pageName),
          notes: notes.slice(0, 1000),
        });
      }
    } catch (err) {
      console.warn(`  Messenger conversations failed for page ${pageId}: ${err instanceof Error ? err.message : err}`);
    }

    // (b) Instant Form leads
    try {
      const forms = await metaLeadsFetch(`${pageId}/leadgen_forms`, { fields: "id,name" }, META_LEADS_VERSION, pageToken);
      const formList = forms?.data ?? forms ?? [];
      for (const form of formList) {
        if (!form || !form.id) continue;
        try {
          const leads = await metaLeadsFetch(`${form.id}/leads`, { fields: "id,created_time,field_data", limit: "100" }, META_LEADS_VERSION, pageToken);
          const formLeads = leads?.data ?? leads ?? [];
          for (const l of formLeads) {
            if (!l || !l.id) continue;
            const fields = Array.isArray(l.field_data) ? l.field_data : [];
            const get = (name) =>
              fields.find((f) => String(f?.name ?? "").toLowerCase() === name.toLowerCase())?.values?.[0];
            const fullName = get("full_name") ?? get("full name") ?? "Instant Form Lead";
            const email = isRealEmail(get("email"));
            const phone = get("phone_number") ?? get("phone");
            rows.push({
              external_id: `meta_form_${l.id}`,
              name: fullName,
              phone: typeof phone === "string" && phone.trim() ? phone : "+0000000000",
              email,
              preferred_language: mapLanguage(get("language")),
              buyer_type: "End-User",
              property_focus: "Inbound",
              status: "New",
              lead_score: 0,
              source: `Meta Ads (${form.name ?? "Lead Form"})`,
              notes: `Instant form lead created ${l.created_time ?? ""}`.slice(0, 1000),
            });
          }
        } catch (err) {
          console.warn(`  leadgen leads failed for form ${form.id}: ${err instanceof Error ? err.message : err}`);
        }
      }
    } catch (err) {
      console.warn(`  leadgen_forms failed for page ${pageId}: ${err instanceof Error ? err.message : err}`);
    }
  }

  if (rows.length === 0) {
    console.log("No Meta Messenger/lead-form leads found to backfill.");
    return;
  }

  await sbUpsert("leads", rows, "external_id");
  await setSyncState("meta_leads", "full_backfill");
  console.log(`Backfilled leads: ${rows.length} Meta lead(s).`);
}
(async () => {
  const targets = target === "all" ? ["meta", "meta_leads"] : [target];
  if (!["meta", "meta_leads", "all"].includes(target)) {
    console.error("Unknown target. Use: meta | meta_leads | all");
    process.exit(1);
  }
  for (const t of targets) {
    const state = await getSyncState(t);
    if (state?.last_synced_at && !force) {
      console.log(`Already backfilled on ${state.last_synced_at} (pass --force to re-run)`);
      continue;
    }
    try {
      if (t === "meta") await backfillMeta();
      else if (t === "meta_leads") await backfillMetaLeads();
    } catch (err) {
      console.error(`Backfill failed for ${t}: ${err instanceof Error ? err.message : err}`);
      process.exitCode = 1;
    }
  }
})();
