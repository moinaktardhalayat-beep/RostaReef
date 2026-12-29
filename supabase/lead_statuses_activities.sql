-- Widen lead status and activity type checks for the ported Leads table/drawer.
-- Run this once on an existing Supabase database.

alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads
    add constraint leads_status_check
    check (status in (
        'New', 'Contacted', 'Qualified', 'Viewing Booked', 'Negotiation',
        'Closed Won', 'Closed Lost',
        'Call Made', 'Meeting Set', 'Follow-up Required', 'Hot', 'Closed', 'Lost'
    ));

alter table public.activities drop constraint if exists activities_activity_type_check;
alter table public.activities
    add constraint activities_activity_type_check
    check (activity_type in (
        'Call Made', 'WhatsApp Sent', 'Meeting Set', 'Follow-up Scheduled', 'Site Visit',
        'Note', 'Call', 'WhatsApp', 'Meeting', 'Follow-up'
    ));

-- Refresh PostgREST's schema cache so the new constraints are visible immediately.
notify pgrst, 'reload schema';
