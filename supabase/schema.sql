-- RostaReef.AI CRM - Supabase Production Schema
-- Clean, idempotent schema. Safe to re-run.

create extension if not exists "uuid-ossp";

-- 1. Leads
create table if not exists public.leads (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    phone text not null,
    email text,
    preferred_language text not null default 'English'
        check (preferred_language in ('English', 'Hindi', 'Kannada', 'Gujarati', 'Other')),
    buyer_type text not null default 'Investor'
        check (buyer_type in ('Investor', 'End-User')),
    property_focus text not null default 'Inbound'
        check (property_focus in ('Inbound', 'Outbound')),
    budget_min_aed bigint not null default 0,
    budget_max_aed bigint not null default 0,
    preferred_areas text[] not null default '{}',
    status text not null default 'New'
        check (status in ('New', 'Contacted', 'Qualified', 'Viewing Booked', 'Negotiation', 'Closed Won', 'Closed Lost', 'Call Made', 'Meeting Set', 'Follow-up Required', 'Hot', 'Closed', 'Lost')),
    call_made boolean not null default false,
    meeting_set boolean not null default false,
    followup_required boolean not null default false,
    next_followup_at timestamptz,
    whatsapp_call_permission text not null default 'none'
        check (whatsapp_call_permission in ('none', 'requested', 'temporary', 'permanent')),
    lead_score int not null default 0 check (lead_score >= 0 and lead_score <= 100),
    score_reason text,
    source text not null default 'Direct Inquiry',
    matched_project_name text,
    notes text,
    external_id text unique,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. Activities
create table if not exists public.activities (
    id uuid primary key default gen_random_uuid(),
    lead_id uuid not null references public.leads(id) on delete cascade,
    activity_type text not null
        check (activity_type in ('Call Made', 'WhatsApp Sent', 'Meeting Set', 'Follow-up Scheduled', 'Site Visit', 'Note', 'Call', 'WhatsApp', 'Meeting', 'Follow-up')),
    outcome text,
    notes text,
    occurred_at timestamptz not null default now(),
    created_at timestamptz not null default now()
);

-- 3. Ad Metrics Daily
create table if not exists public.ad_metrics_daily (
    id uuid primary key default gen_random_uuid(),
    platform text not null check (platform in ('meta', 'google')),
    campaign_name text not null,
    spend_aed numeric(10,2) not null default 0,
    impressions integer not null default 0,
    clicks integer not null default 0,
    leads_count integer not null default 0,
    status text,
    currency text, -- source-provided (never defaulted)
    date date not null default current_date,
    created_at timestamptz not null default now()
);

-- Avoid duplicate ad-metric rows per campaign per day (used by /api/sync/meta upsert).
create unique index if not exists uq_ad_metrics_campaign_date
    on public.ad_metrics_daily (platform, campaign_name, date);

-- 4. Social Metrics Daily
create table if not exists public.social_metrics_daily (
    id uuid primary key default gen_random_uuid(),
    platform text not null check (platform in ('instagram', 'youtube', 'tiktok')),
    views integer not null default 0,
    likes integer not null default 0,
    comments_total integer not null default 0,
    shares integer not null default 0,
    followers integer not null default 0,
    date date not null default current_date,
    created_at timestamptz not null default now()
);

-- 5. Social Comments
create table if not exists public.social_comments (
    id uuid primary key default gen_random_uuid(),
    platform text not null check (platform in ('instagram', 'youtube', 'tiktok')),
    post_title text,
    author_handle text,
    comment_text text,
    detected_language text,
    is_high_intent boolean not null default false,
    intent_score integer not null default 0,
    intent_reason text,
    converted_lead_id uuid references public.leads(id) on delete set null,
    created_at timestamptz not null default now()
);

-- 6. Agent Messages
create table if not exists public.agent_messages (
    id uuid primary key default gen_random_uuid(),
    lead_id uuid not null references public.leads(id) on delete cascade,
    channel text not null check (channel in ('whatsapp', 'voice_call')),
    direction text not null check (direction in ('inbound', 'outbound')),
    language text,
    transcript text,
    summary text,
    recording_url text,
    created_at timestamptz not null default now()
);

-- 9. AI Ad Campaign Plans
create table if not exists public.ad_campaign_plans (
    id uuid primary key default gen_random_uuid(),
    target_community text not null,
    budget_aed numeric(10,2) not null default 0,
    objective text,
    brief_json jsonb not null default '{}'::jsonb,
    status text not null default 'draft',
    created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_leads_status on public.leads(status);
create index if not exists idx_leads_score on public.leads(lead_score desc);
create index if not exists idx_leads_next_followup on public.leads(next_followup_at);
create index if not exists idx_activities_lead_id on public.activities(lead_id);
create index if not exists idx_activities_occurred_at on public.activities(occurred_at desc);
create index if not exists idx_ad_metrics_date on public.ad_metrics_daily(date desc);
create index if not exists idx_social_metrics_date on public.social_metrics_daily(date desc);
create index if not exists idx_social_comments_intent on public.social_comments(is_high_intent, intent_score desc);
create index if not exists idx_agent_messages_lead_id on public.agent_messages(lead_id);

-- Row Level Security
alter table public.leads enable row level security;
alter table public.activities enable row level security;
alter table public.ad_metrics_daily enable row level security;
alter table public.social_metrics_daily enable row level security;
alter table public.social_comments enable row level security;
alter table public.agent_messages enable row level security;
alter table public.ad_campaign_plans enable row level security;

create policy "Allow all leads" on public.leads for all using (true) with check (true);
create policy "Allow all activities" on public.activities for all using (true) with check (true);
create policy "Allow all ad_metrics" on public.ad_metrics_daily for all using (true) with check (true);
create policy "Allow all social_metrics" on public.social_metrics_daily for all using (true) with check (true);
create policy "Allow all social_comments" on public.social_comments for all using (true) with check (true);
create policy "Allow all agent_messages" on public.agent_messages for all using (true) with check (true);
create policy "Allow all ad_campaign_plans" on public.ad_campaign_plans for all using (true) with check (true);

-- Refresh PostgREST's schema cache so newly added columns/constraints are visible immediately.
-- Migration notes (idempotent; run if ad_metrics_daily already exists):
-- ALTER TABLE public.ad_metrics_daily ADD COLUMN IF NOT EXISTS status text;
-- ALTER TABLE public.ad_metrics_daily ADD COLUMN IF NOT EXISTS currency text;
-- ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS external_id text;
-- CREATE UNIQUE INDEX IF NOT EXISTS uq_leads_external_id ON public.leads (external_id);
-- CREATE UNIQUE INDEX IF NOT EXISTS uq_ad_metrics_campaign_date ON public.ad_metrics_daily (platform, campaign_name, date);

-- Sync state for one-time historical backfills (see scripts/backfill.mjs).
create table if not exists public.sync_state (
    provider text primary key, -- 'meta' | 'meta_leads'
    last_sync_type text,
    last_synced_at timestamptz,
    created_at timestamptz not null default now()
);

ALTER TABLE public.sync_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all sync_state" on public.sync_state for all using (true) with check (true);

NOTIFY pgrst, 'reload schema';
