import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { initialLeads } from "@/lib/mock/leads";
import { initialActivities } from "@/lib/mock/activities";
import { mockSocialComments } from "@/lib/mock/social-data";
import { mockAgentMessages } from "@/lib/mock/agent-data";
import { mockKnowledgeBase } from "@/lib/mock/knowledge-base-data";
import { mockAdMetrics } from "@/lib/mock/ad-data";
import type {
  Lead,
  Activity,
  LeadStatus,
  ActivityType,
  KnowledgeBaseItem,
  KnowledgeBaseCategory,
  BillingType,
} from "@/types";
import type { DataMode } from "@/lib/data-mode";

export class SupabaseUnavailableError extends Error {
  code = "SUPABASE_UNAVAILABLE" as const;
  constructor(message = "Supabase is unavailable in live mode") {
    super(message);
    this.name = "SupabaseUnavailableError";
  }
}

export type LeadInput = {
  name: string;
  phone: string;
  email?: string | null;
  preferred_language: string;
  buyer_type: "Investor" | "End-User";
  property_focus: "Inbound" | "Outbound";
  budget_min_aed: number;
  budget_max_aed: number;
  preferred_areas?: string[];
  status?: LeadStatus;
  whatsapp_call_permission?: "none" | "requested" | "temporary" | "permanent";
  source?: string;
  matched_project_name?: string;
  notes?: string;
};

export type ActivityInput = {
  lead_id: string;
  activity_type: ActivityType;
  outcome?: string;
  notes?: string;
};

// ---------------------------------------------------------------------------
// Demo (in-memory) store — used ONLY in "mock" mode. Backed on globalThis so
// all route handlers share one instance in dev/prod.
// ---------------------------------------------------------------------------
type DemoStore = {
  leads: Lead[];
  activities: Activity[];
  comments: Record<string, { converted_lead_id?: string | null }>;
  kbItems: KnowledgeBaseItem[];
};

const globalForDemo = globalThis as unknown as { __demoStore?: DemoStore };

function getDemoStore(): DemoStore {
  if (!globalForDemo.__demoStore) {
    globalForDemo.__demoStore = {
      leads: initialLeads.map((l) => ({ ...l, activities: l.activities ?? [] })),
      activities: initialActivities.map((a) => ({ ...a })),
      comments: {},
      kbItems: mockKnowledgeBase.map((item) => ({ ...item })),
    };
  }
  return globalForDemo.__demoStore;
}

const demoStore = getDemoStore();

const demoCommentIndex: Record<string, (typeof mockSocialComments)[number]> = Object.fromEntries(
  mockSocialComments.map((c) => [c.id, c])
);

function nowIso(): string {
  return new Date().toISOString();
}

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

function buildLead(input: LeadInput): Lead {
  return {
    id: newId("lead"),
    name: input.name,
    phone: input.phone,
    email: input.email ?? undefined,
    preferred_language: (input.preferred_language as Lead["preferred_language"]) ?? "Other",
    buyer_type: input.buyer_type,
    property_focus: input.property_focus,
    budget_min_aed: input.budget_min_aed,
    budget_max_aed: input.budget_max_aed,
    preferred_areas: input.preferred_areas ?? [],
    status: (input.status ?? "New") as LeadStatus,
    call_made: false,
    meeting_set: false,
    followup_required: true,
    next_followup_at: null,
    whatsapp_call_permission: input.whatsapp_call_permission ?? "none",
    lead_score: 0,
    source: input.source ?? "Manual",
    matched_project_name: input.matched_project_name,
    notes: input.notes,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
}

function buildActivity(input: ActivityInput): Activity {
  return {
    id: newId("act"),
    lead_id: input.lead_id,
    activity_type: input.activity_type,
    outcome: input.outcome,
    notes: input.notes,
    occurred_at: nowIso(),
    created_at: nowIso(),
  };
}

function deriveLeadFlags(activityType: ActivityType): Partial<Lead> {
  const patch: Partial<Lead> = { updated_at: nowIso() };
  switch (activityType) {
    case "Call Made":
      patch.call_made = true;
      patch.followup_required = false;
      break;
    case "Meeting Set":
      patch.meeting_set = true;
      patch.followup_required = false;
      break;
    case "Follow-up Scheduled":
      patch.followup_required = true;
      break;
    case "Site Visit":
      patch.meeting_set = true;
      patch.followup_required = true;
      break;
    case "WhatsApp Sent":
      break;
  }
  return patch;
}

// ---------------------------------------------------------------------------
// Mode guard — in LIVE mode we MUST have a working Supabase admin client or we
// throw a SUPABASE_UNAVAILABLE error (no silent mock fallback).
// ---------------------------------------------------------------------------
function requireAdmin(admin: SupabaseClient | null): SupabaseClient {
  if (!admin) {
    throw new SupabaseUnavailableError(
      "Supabase env vars (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are not set in live mode"
    );
  }
  return admin;
}

function throwIfError<T>(error: { message: string } | null, data: T | null): T {
  if (error) throw new SupabaseUnavailableError(error.message);
  if (data === null) throw new SupabaseUnavailableError("Supabase returned no data");
  return data as T;
}

// ---------------------------------------------------------------------------
// Lead operations
// ---------------------------------------------------------------------------
export async function createLead(input: LeadInput, mode: DataMode): Promise<Lead> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("leads")
      .insert({
        name: input.name,
        phone: input.phone,
        email: input.email ?? null,
        preferred_language: input.preferred_language,
        buyer_type: input.buyer_type,
        property_focus: input.property_focus,
        budget_min_aed: input.budget_min_aed,
        budget_max_aed: input.budget_max_aed,
        preferred_areas: input.preferred_areas ?? [],
        status: input.status ?? "New",
        call_made: false,
        meeting_set: false,
        followup_required: true,
        whatsapp_call_permission: input.whatsapp_call_permission ?? "none",
        source: input.source ?? "Manual",
        matched_project_name: input.matched_project_name ?? null,
        notes: input.notes ?? null,
        lead_score: 0,
      })
      .select()
      .single();
    return throwIfError(error, data) as unknown as Lead;
  }
  const lead = buildLead(input);
  demoStore.leads.push(lead);
  return lead;
}

export async function updateLead(
  id: string,
  patch: Partial<Lead>,
  mode: DataMode
): Promise<Lead | null> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("leads")
      .update({ ...patch, updated_at: nowIso() })
      .eq("id", id)
      .select()
      .single();
    if (error) {
      // Not found vs unavailable: surface unavailable as SUPABASE_UNAVAILABLE.
      if (/not found/i.test(error.message)) return null;
      throw new SupabaseUnavailableError(error.message);
    }
    if (!data) return null;
    return data as unknown as Lead;
  }

  const idx = demoStore.leads.findIndex((l) => l.id === id);
  if (idx === -1) return null;
  demoStore.leads[idx] = { ...demoStore.leads[idx], ...patch, updated_at: nowIso() };
  return demoStore.leads[idx];
}

export async function getLead(id: string, mode: DataMode): Promise<Lead | null> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin.from("leads").select("*").eq("id", id).single();
    if (error) {
      if (/not found/i.test(error.message)) return null;
      throw new SupabaseUnavailableError(error.message);
    }
    if (!data) return null;
    return data as unknown as Lead;
  }
  return demoStore.leads.find((l) => l.id === id) ?? null;
}

export async function getLeads(mode: DataMode): Promise<Lead[]> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin.from("leads").select("*").order("created_at", { ascending: false });
    if (error) throw new SupabaseUnavailableError(error.message);
    return (data ?? []) as unknown as Lead[];
  }
  return demoStore.leads;
}

// ---------------------------------------------------------------------------
// Activity creation with automatic lead-flag updates
// ---------------------------------------------------------------------------
export async function createActivity(input: ActivityInput, mode: DataMode): Promise<Activity> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data: activity, error } = await admin
      .from("activities")
      .insert({
        lead_id: input.lead_id,
        activity_type: input.activity_type,
        outcome: input.outcome ?? null,
        notes: input.notes ?? null,
        occurred_at: nowIso(),
      })
      .select()
      .single();
    if (error) throw new SupabaseUnavailableError(error.message);
    const { error: leadErr } = await admin
      .from("leads")
      .update(deriveLeadFlags(input.activity_type))
      .eq("id", input.lead_id);
    if (leadErr) throw new SupabaseUnavailableError(leadErr.message);
    return activity as unknown as Activity;
  }

  const activity = buildActivity(input);
  demoStore.activities.push(activity);
  const lead = demoStore.leads.find((l) => l.id === input.lead_id);
  if (lead) {
    Object.assign(lead, deriveLeadFlags(input.activity_type), { updated_at: nowIso() });
  }
  return activity;
}

export async function getActivities(mode: DataMode): Promise<Activity[]> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("activities")
      .select("*")
      .order("occurred_at", { ascending: false });
    if (error) throw new SupabaseUnavailableError(error.message);
    return (data ?? []) as unknown as Activity[];
  }
  return demoStore.activities;
}

// ---------------------------------------------------------------------------
// Convert a high-intent social comment into a lead
// ---------------------------------------------------------------------------
export async function convertCommentToLead(
  commentId: string,
  input: LeadInput,
  mode: DataMode
): Promise<{ lead: Lead; commentId: string }> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data: lead, error } = await admin
      .from("leads")
      .insert({
        name: input.name,
        phone: input.phone,
        email: input.email ?? null,
        preferred_language: input.preferred_language,
        buyer_type: input.buyer_type,
        property_focus: input.property_focus,
        budget_min_aed: input.budget_min_aed,
        budget_max_aed: input.budget_max_aed,
        preferred_areas: input.preferred_areas ?? [],
        status: "New",
        call_made: false,
        meeting_set: false,
        followup_required: true,
        whatsapp_call_permission: "none",
        source: input.source ?? `Social (${input.source})`,
        matched_project_name: input.matched_project_name ?? null,
        notes: input.notes ?? null,
        lead_score: 0,
      })
      .select()
      .single();
    if (error) throw new SupabaseUnavailableError(error.message);
    // Best-effort: mark the source comment converted (non-fatal if column/table missing).
    await admin.from("social_comments").update({ converted_lead_id: lead.id }).eq("id", commentId);
    return { lead: lead as unknown as Lead, commentId };
  }

  const lead = buildLead(input);
  demoStore.leads.push(lead);
  if (demoCommentIndex[commentId]) demoStore.comments[commentId] = { converted_lead_id: lead.id };
  return { lead, commentId };
}

export async function getSocialComments(mode: DataMode): Promise<typeof mockSocialComments> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("social_comments")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new SupabaseUnavailableError(error.message);
    return (data ?? []) as unknown as typeof mockSocialComments;
  }
  return mockSocialComments;
}

export async function getAgentMessages(mode: DataMode) {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("agent_messages")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new SupabaseUnavailableError(error.message);
    return (data ?? []) as unknown as typeof mockAgentMessages;
  }
  return mockAgentMessages;
}

// ---------------------------------------------------------------------------
// Knowledge Base (knowledge_base table in live mode, mock store in demo mode)
// ---------------------------------------------------------------------------
export type KnowledgeBaseInput = {
  category?: KnowledgeBaseCategory;
  title: string;
  content: string;
  price_aed?: number | null;
  billing_type?: BillingType | null;
  typical_market_aed?: string | null;
  is_active?: boolean;
  sort_order?: number;
};

const KB_MISSING_TABLE_MESSAGE =
  "Knowledge Base table is missing in Supabase. Run supabase/knowledge_base.sql in the Supabase SQL Editor, then retry.";

function kbError(error: { message: string } | null): never {
  const message = error?.message ?? "Knowledge Base query failed";
  if (/does not exist|schema cache|could not find the table|relation .*knowledge_base/i.test(message)) {
    throw new SupabaseUnavailableError(KB_MISSING_TABLE_MESSAGE);
  }
  throw new SupabaseUnavailableError(message);
}

function sortKbItems(items: KnowledgeBaseItem[]): KnowledgeBaseItem[] {
  return [...items].sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));
}

function buildKbItem(input: KnowledgeBaseInput): KnowledgeBaseItem {
  return {
    id: newId("kb"),
    category: input.category ?? "pricing",
    title: input.title,
    content: input.content,
    price_aed: input.price_aed ?? null,
    billing_type: input.billing_type ?? null,
    typical_market_aed: input.typical_market_aed ?? null,
    is_active: input.is_active ?? true,
    sort_order: input.sort_order ?? 0,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
}

export async function getKnowledgeBase(mode: DataMode): Promise<KnowledgeBaseItem[]> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("knowledge_base")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) kbError(error);
    return (data ?? []) as unknown as KnowledgeBaseItem[];
  }
  return sortKbItems(demoStore.kbItems);
}

export const KNOWLEDGE_BASE_CATEGORIES: KnowledgeBaseCategory[] = [
  "pricing",
  "service",
  "faq",
  "case_study",
  "quote_rule",
];

export type KnowledgeBaseQuery = {
  q?: string;
  category?: KnowledgeBaseCategory;
  activeOnly?: boolean;
};

/**
 * Fetch Knowledge Base rows for the current mode, then apply the read-only
 * search filters. Live mode uses Supabase only (errors propagate, no mock
 * fallback). Demo mode uses the in-memory demo store.
 */
export async function searchKnowledgeBase(
  query: KnowledgeBaseQuery,
  mode: DataMode
): Promise<KnowledgeBaseItem[]> {
  const items = await getKnowledgeBase(mode);
  const activeOnly = query.activeOnly ?? true;
  const needle = query.q?.trim().toLowerCase() ?? "";

  return items.filter((item) => {
    if (activeOnly && !item.is_active) return false;
    if (query.category && item.category !== query.category) return false;
    if (needle) {
      const haystack = `${item.title} ${item.content}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export async function createKnowledgeBaseItem(
  input: KnowledgeBaseInput,
  mode: DataMode
): Promise<KnowledgeBaseItem> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("knowledge_base")
      .insert({
        category: input.category ?? "pricing",
        title: input.title,
        content: input.content,
        price_aed: input.price_aed ?? null,
        billing_type: input.billing_type ?? null,
        typical_market_aed: input.typical_market_aed ?? null,
        is_active: input.is_active ?? true,
        sort_order: input.sort_order ?? 0,
      })
      .select()
      .single();
    if (error) kbError(error);
    if (!data) throw new SupabaseUnavailableError("Supabase returned no data");
    return data as unknown as KnowledgeBaseItem;
  }
  const item = buildKbItem(input);
  demoStore.kbItems.push(item);
  return item;
}

export async function updateKnowledgeBaseItem(
  id: string,
  patch: Partial<KnowledgeBaseInput>,
  mode: DataMode
): Promise<KnowledgeBaseItem | null> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("knowledge_base")
      .update({ ...patch, updated_at: nowIso() })
      .eq("id", id)
      .select()
      .single();
    if (error) {
      if (error.code === "PGRST116" || /not found|0 rows/i.test(error.message)) return null;
      kbError(error);
    }
    if (!data) return null;
    return data as unknown as KnowledgeBaseItem;
  }
  const idx = demoStore.kbItems.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  demoStore.kbItems[idx] = { ...demoStore.kbItems[idx], ...patch, updated_at: nowIso() };
  return demoStore.kbItems[idx];
}

export async function deleteKnowledgeBaseItem(id: string, mode: DataMode): Promise<boolean> {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { error } = await admin.from("knowledge_base").delete().eq("id", id);
    if (error) kbError(error);
    return true;
  }
  const before = demoStore.kbItems.length;
  demoStore.kbItems = demoStore.kbItems.filter((item) => item.id !== id);
  return demoStore.kbItems.length < before;
}

// ---------------------------------------------------------------------------
// Meta ad metrics (ad_metrics_daily, unique on platform+campaign_name+date)
// ---------------------------------------------------------------------------
export type AdMetricInput = {
  platform: "meta";
  campaign_name: string;
  spend_aed: number;
  impressions: number;
  clicks: number;
  leads_count: number;
  date: string;
  status?: string | null;
  currency?: string | null;
};

export async function getAdMetrics(mode: DataMode) {
  if (mode === "live") {
    const admin = requireAdmin(getSupabaseAdmin());
    const { data, error } = await admin
      .from("ad_metrics_daily")
      .select("*")
      .order("date", { ascending: false });
    if (error) throw new SupabaseUnavailableError(error.message);
    return (data ?? []) as unknown as Array<{
      id: string;
      platform: string;
      campaign_name: string;
      spend_aed: number;
      impressions: number;
      clicks: number;
      leads_count: number;
      date: string;
      status?: string | null;
      currency?: string | null;
      created_at?: string;
    }>;
  }
  return mockAdMetrics;
}

export async function upsertAdMetrics(
  rows: AdMetricInput[],
  mode: DataMode
): Promise<{ synced: number; mode: "live" | "demo" }> {
  if (mode === "live") {
    if (rows.length === 0) return { synced: 0, mode: "live" };
    const admin = requireAdmin(getSupabaseAdmin());
    const { error } = await admin.from("ad_metrics_daily").upsert(
      rows.map((r) => ({
        platform: r.platform,
        campaign_name: r.campaign_name,
        spend_aed: r.spend_aed,
        impressions: r.impressions,
        clicks: r.clicks,
        leads_count: r.leads_count,
        date: r.date,
        status: r.status ?? null,
        currency: r.currency ?? null,
      })),
      { onConflict: "platform,campaign_name,date" }
    );
    if (error) throw new SupabaseUnavailableError(error.message);
    return { synced: rows.length, mode: "live" };
  }
  return { synced: rows.length, mode: "demo" };
}

export { demoCommentIndex };
