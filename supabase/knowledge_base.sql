-- RostaReef.AI — Knowledge Base (pricing, services, FAQ, case studies, quote rules)
-- Clean, idempotent migration. Safe to re-run in the Supabase SQL Editor.

create extension if not exists "uuid-ossp";

create table if not exists public.knowledge_base (
    id uuid primary key default gen_random_uuid(),
    category text not null check (category in ('pricing', 'service', 'faq', 'case_study', 'quote_rule')),
    title text not null,
    content text not null,
    price_aed numeric null,
    billing_type text null check (billing_type in ('one_time', 'monthly', 'usage', 'variable', 'custom')),
    typical_market_aed text null,
    is_active boolean not null default true,
    sort_order int not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_knowledge_base_category on public.knowledge_base(category);
create index if not exists idx_knowledge_base_active on public.knowledge_base(is_active);
create index if not exists idx_knowledge_base_sort on public.knowledge_base(sort_order);

-- Row Level Security — internal CRM usage only.
-- The server-side service-role key bypasses RLS; signed-in internal users
-- (authenticated) get full read/write access to the knowledge base.
alter table public.knowledge_base enable row level security;

drop policy if exists "knowledge_base_select_authenticated" on public.knowledge_base;
drop policy if exists "knowledge_base_insert_authenticated" on public.knowledge_base;
drop policy if exists "knowledge_base_update_authenticated" on public.knowledge_base;
drop policy if exists "knowledge_base_delete_authenticated" on public.knowledge_base;

create policy "knowledge_base_select_authenticated"
    on public.knowledge_base for select
    to authenticated
    using (true);

create policy "knowledge_base_insert_authenticated"
    on public.knowledge_base for insert
    to authenticated
    with check (true);

create policy "knowledge_base_update_authenticated"
    on public.knowledge_base for update
    to authenticated
    using (true)
    with check (true);

create policy "knowledge_base_delete_authenticated"
    on public.knowledge_base for delete
    to authenticated
    using (true);

-- Seed: RostaReef.AI pricing rows (idempotent via clean title check).
insert into public.knowledge_base
    (category, title, content, price_aed, billing_type, typical_market_aed, is_active, sort_order)
select
    'pricing',
    'Platform Setup',
    'CRM, WhatsApp bots, AI voice setup & start-up.',
    5000,
    'one_time',
    'typical market: 12,000 AED',
    true,
    1
where not exists (select 1 from public.knowledge_base where title = 'Platform Setup');

insert into public.knowledge_base
    (category, title, content, price_aed, billing_type, typical_market_aed, is_active, sort_order)
select
    'pricing',
    'Custom Secure Website',
    'Fast, mobile-friendly custom secure website (separate setup).',
    3000,
    'one_time',
    'typical market: 4,500 AED',
    true,
    2
where not exists (select 1 from public.knowledge_base where title = 'Custom Secure Website');

insert into public.knowledge_base
    (category, title, content, price_aed, billing_type, typical_market_aed, is_active, sort_order)
select
    'pricing',
    'Managed Run',
    'Monthly managed run (excludes ad spend & third-party charges).',
    100,
    'monthly',
    'typical market: 1,000–3,000 AED/mo',
    true,
    3
where not exists (select 1 from public.knowledge_base where title = 'Managed Run');

insert into public.knowledge_base
    (category, title, content, price_aed, billing_type, typical_market_aed, is_active, sort_order)
select
    'pricing',
    'AI Ads Production',
    'AI-powered ad creative production.',
    200,
    'one_time',
    'typical market: 300 AED',
    true,
    4
where not exists (select 1 from public.knowledge_base where title = 'AI Ads Production');

insert into public.knowledge_base
    (category, title, content, price_aed, billing_type, typical_market_aed, is_active, sort_order)
select
    'pricing',
    'Voice Agent Usage',
    '300 AED per 16 full hours, billed monthly as used.',
    300,
    'usage',
    'typical market: ~423 AED / 16 hrs',
    true,
    5
where not exists (select 1 from public.knowledge_base where title = 'Voice Agent Usage');

insert into public.knowledge_base
    (category, title, content, price_aed, billing_type, typical_market_aed, is_active, sort_order)
select
    'pricing',
    'Meta & Google Ad Spend',
    'Variable, paid directly to Meta / Google.',
    null,
    'variable',
    null,
    true,
    6
where not exists (select 1 from public.knowledge_base where title = 'Meta & Google Ad Spend');

insert into public.knowledge_base
    (category, title, content, price_aed, billing_type, typical_market_aed, is_active, sort_order)
select
    'pricing',
    'Custom / Extra Items',
    'Agreed per plan.',
    null,
    'custom',
    null,
    true,
    7
where not exists (select 1 from public.knowledge_base where title = 'Custom / Extra Items');

-- Refresh PostgREST's schema cache so the new table is visible immediately.
notify pgrst, 'reload schema';
