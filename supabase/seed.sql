-- RostaReef.AI CRM - Supabase Seed Data
-- 1. Leads
insert into public.leads (
    id, name, phone, email, preferred_language, buyer_type, property_focus,
    budget_min_aed, budget_max_aed, preferred_areas, status,
    call_made, meeting_set, followup_required, next_followup_at,
    whatsapp_call_permission, lead_score, score_reason, source, matched_project_name, notes
) values
(
    '00000000-0000-0000-0000-000000000001',
    'Rajesh Patel',
    '+971 50 839 2104',
    'rajesh.patel@diamonds.co.in',
    'Gujarati',
    'Investor',
    'Inbound',
    2500000,
    4500000,
    ARRAY['Business Bay', 'Downtown Dubai'],
    'Hot',
    true,
    true,
    true,
    now() - interval '2 hours',
    'permanent',
    96,
    'High intent: Cash investor looking for 2 units in Business Bay • Follow-up overdue 2 hrs',
    'Instagram Ad (Meta)',
    'RostaReef Growth Plan',
    'Diamond merchant in Surat/Deira. Prefers 70/30 or 1% post-handover payment plan.'
),
(
    '00000000-0000-0000-0000-000000000002',
    'Ananya Gowda',
    '+971 52 441 9876',
    'ananya.g@techventures.ae',
    'Kannada',
    'End-User',
    'Inbound',
    1400000,
    2200000,
    ARRAY['JVC', 'Dubai Hills Estate'],
    'Meeting Set',
    true,
    true,
    false,
    now() + interval '1 day',
    'permanent',
    89,
    'Scheduled zoom call for RostaReef Starter Plan • High buyer intent',
    'YouTube Ad',
    'RostaReef Starter Plan',
    'Software Director relocated from Bengaluru to Dubai Silicon Oasis. Moving with family in 2026.'
),
(
    '00000000-0000-0000-0000-000000000003',
    'Vikram Malhotra',
    '+971 58 662 1098',
    'v.malhotra@capitalsingapore.com',
    'Hindi',
    'Investor',
    'Inbound',
    3500000,
    8000000,
    ARRAY['Dubai', 'Bengaluru'],
    'Follow-up Required',
    true,
    false,
    true,
    now() - interval '1 day',
    'temporary',
    88,
    'Asked for 2BHK payment plan on WhatsApp • Follow-up overdue 1 day',
    'Instagram Comment Radar',
    'RostaReef Enterprise Plan',
    'NRI Banker in DIFC/Singapore. Wants high rental yield > 7.5% and capital appreciation.'
),
(
    '00000000-0000-0000-0000-000000000004',
    'Sophie Henderson',
    '+971 54 991 3321',
    'sophie.h@hendersonlegal.co.uk',
(
    '00000000-0000-0000-0000-000000000005',
    'Suresh Kulkarni',
    '+971 55 120 7432',
    'suresh.kulkarni@tatagroup.in',
    'Hindi',
    'Investor',
    'Inbound',
    1100000,
    1800000,
    ARRAY['Pune', 'JVC'],
    'New',
    false,
    false,
    true,
    now() - interval '4 hours',
    'requested',
    82,
    'Submitted Airport expansion inquiry • Follow-up overdue 4 hrs',
    'Meta Lead Form',
    'RostaReef WhatsApp Add-on',
    'Interested in Pune appreciation around Al Maktoum Airport expansion.'
),
(
    '00000000-0000-0000-0000-000000000006',
    'Pooja Shah',
    '+971 56 312 8890',
    'pooja.shah@ahmedabadexport.com',
    'Gujarati',
    'Investor',
    'Inbound',
    2000000,
    3000000,
    ARRAY['Business Bay', 'JVC'],
    'Call Made',
    true,
    false,
    true,
    now() + interval '2 days',
    'temporary',
    75,
    'Completed screening call in Gujarati • Requested payment brochure',
    'Instagram Ad (Meta)',
    'RostaReef Voice Agent Plan',
    'Export business owner, comparing Voice Agent plan with monthly plan.'
),
(
    '00000000-0000-0000-0000-000000000007',
    'Karthik Venkat',
    '+971 50 782 1199',
    'karthik.v@mysoretech.io',
    'Kannada',
    'Investor',
    'Inbound',
    1800000,
    2500000,
    ARRAY['Pune', 'Al Furjan'],
    'Meeting Set',
    true,
    true,
    false,
    now() + interval '3 days',
    'permanent',
    78,
    'Site visit to Pune expo avenue booked for Saturday',
    'TikTok Inbound',
    'RostaReef Full Suite',
    'Prefers a full-suite package. Interested in onboarding offers.'
);

-- 3. Ad Metrics Daily
insert into public.ad_metrics_daily (platform, campaign_name, spend_aed, impressions, clicks, leads_count, date) values
('meta', 'RostaReef AI Demo — Hindi Video Campaign', 1420.00, 48200, 1680, 24, current_date),
('meta', 'RostaReef WhatsApp Automation — Lead Form', 2150.00, 62100, 2210, 31, current_date),
('google', 'Search: AI Lead Automation Software', 1890.00, 14200, 890, 18, current_date),
('meta', 'RostaReef AI Demo — Hindi Video Campaign', 1380.00, 46100, 1540, 22, current_date - 1),
('meta', 'RostaReef WhatsApp Automation — Lead Form', 1980.00, 59400, 2100, 28, current_date - 1),
('google', 'Search: AI Lead Automation Software', 1750.00, 13800, 840, 16, current_date - 1);

-- 4. Social Metrics Daily
insert into public.social_metrics_daily (platform, views, likes, comments_total, shares, followers, date) values
('instagram', 184500, 9420, 412, 1240, 38400, current_date),
('youtube', 62300, 3210, 185, 410, 19200, current_date),
('tiktok', 241000, 16800, 890, 3420, 52100, current_date),
('instagram', 176000, 8950, 388, 1150, 38150, current_date - 1),
('youtube', 59800, 3050, 172, 380, 19120, current_date - 1),
('tiktok', 228000, 15900, 840, 3190, 51700, current_date - 1);

-- 5. Social Comments (High Intent Radar)
insert into public.social_comments (platform, post_title, author_handle, comment_text, detected_language, is_high_intent, intent_score, intent_reason) values
('instagram', 'Why AI Follow-Up Beats Manual Calling in 2026', '@amit_surat_investor', 'Is this 70/30 plan available with 50k token? I want 2 units in Delhi or Mumbai. Please DM details in Gujarati or English.', 'Gujarati', true, 94, 'Explicit multi-unit purchase intent, requested payment plan, specified communities'),
('youtube', 'AI Chatbot vs Manual Replies: Response Time Breakdown 2026', '@nri_bangalore_tech', 'Namaskara sir, looking for AI lead follow-up under AED 10k with high ROI. Can you call me on WhatsApp?', 'Kannada', true, 91, 'Expressed exact budget, target community JVC, direct WhatsApp callback request'),
('instagram', 'Which AI CRM Delivers Faster Lead Response in 2026?', '@deepak_dubai_ventures', 'Bhai setup 2026 end pakka hai kya? Premium plan mil sakta hai 2M budget pe? DM me pricing breakdown.', 'Hindi', true, 89, 'Premium plan qualification query with 2M budget and handover timeline verification'),
('tiktok', 'Inside a 24/7 AI Sales Agent for Service Businesses', '@sarah_london_expat', 'Launching a new clinic in September. Looking to automate leads and WhatsApp replies. How do I get started?', 'English', true, 87, 'Expats relocating with planned moving date, seeking ready service with mortgage support'),
('instagram', 'Top 5 AI Automation Trends of Q2 2026', '@random_scroller99', 'Nice post! Looks awesome bro', 'English', false, 12, 'Generic social praise without real estate purchasing intent');

-- 2. Activities
insert into public.activities (lead_id, activity_type, outcome, notes, occurred_at) values
('00000000-0000-0000-0000-000000000001', 'WhatsApp Sent', 'Delivered & Read', 'Sent brochure for RostaReef Growth Plan proposal.', now() - interval '3 hours'),
('00000000-0000-0000-0000-000000000001', 'Call Made', 'Connected (4m 20s)', 'Spoke in Gujarati; discussed token booking of AED 50k and premium plan.', now() - interval '1 day'),
('00000000-0000-0000-0000-000000000002', 'Meeting Set', 'Confirmed', 'Google Meet video walkthrough scheduled for Saturday 4 PM.', now() - interval '5 hours'),
('00000000-0000-0000-0000-000000000003', 'Call Made', 'Voice AI Screened', 'Sarvam AI screened in Hindi. Buyer confirmed budget AED 5M cash.', now() - interval '1 day'),
('00000000-0000-0000-0000-000000000004', 'Site Visit', 'Completed', 'Completed a live product walkthrough with the buyer.', now() - interval '2 days'),
('00000000-0000-0000-0000-000000000005', 'WhatsApp Sent', 'Delivered', 'Sent RostaReef AI follow-up workflow and ROI forecast.', now() - interval '6 hours');

-- 8. Agent Messages
insert into public.agent_messages (lead_id, channel, direction, language, transcript, summary, recording_url) values
(
    '00000000-0000-0000-0000-000000000001',
    'whatsapp',
    'inbound',
    'Gujarati',
    'Kem chho bhai! Business Bay ma 2 bedroom nu payment plan moklo na please. 70/30 chhe ke 1%?',
    'Inquired in Gujarati for Business Bay 2BHK with payment plan comparison.',
    null
),
(
    '00000000-0000-0000-0000-000000000002',
    'voice_call',
    'inbound',
    'Kannada',
    'Namaskara, Bengaluru inda matadidini. Dubai Hills alli 2BHK family living ge options nodthidivi. Handover 2026 bekittu.',
    'Screening call in Kannada. High intent relocation buyer, looking for 2BHK handover in 2026 in Dubai Hills/JVC.',
    'https://audio.sarvam.ai/recordings/sample-call-kannada-01.mp3'
),
(
    '00000000-0000-0000-0000-000000000003',
    'whatsapp',
    'outbound',
    'Hindi',
    'Namaste Vikram ji, RostaReef Enterprise Plan ka 2BHK brochure aur 90/10 milestone schedule attach kiya hai. onboarding steps bhi included hain.',
    'Sent brochure and payment schedule for Creek Waters in Hindi with Premium plan guide.',
    null
);

-- 9. AI Ad Campaign Plans
insert into public.ad_campaign_plans (target_community, budget_aed, objective, brief_json, status) values
(
    'Pune & JVC',
    5000.00,
    'High Yield NRI Lead Generation',
    '{"target_languages": ["Hindi", "English", "Gujarati"], "hook_angle": "8.9% Gross Yield in Pune before Airport completion", "target_audiences": ["Indian Tech Founders", "Surat & Mumbai Business Families", "GCC Expats"], "suggested_headlines": ["Earn 8.9% Tax-Free Rental Yield in Dubai", "Surat & Mumbai Investors: 1% Monthly Plan in Dubai"], "call_to_action": "Download 2026 ROI & Payment Plan Guide"}'::jsonb,
    'ready'
),
(
    'Business Bay Waterfront',
    7500.00,
    'Ultra Premium AI Automation Acquisition',
    '{"target_languages": ["English", "Hindi"], "hook_angle": "Direct Canal Views with 70/30 Flexible Developer Terms", "target_audiences": ["High Net Worth NRIs in UK & Singapore", "DIFC & Downtown Professionals"], "suggested_headlines": ["Own a Canal-front Icon in Business Bay", "Zero Tax Luxury Living: 2 & 3 Beds from AED 3.4M"], "call_to_action": "Book Private Video Walkthrough"}'::jsonb,
    'draft'
);

    'English',
    'End-User',
    'Outbound',
    4000000,
    6500000,
    ARRAY['Dubai', 'Palm Jumeirah'],
    'Hot',
    true,
    true,
    false,
    now() + interval '5 hours',
    'permanent',
    84,
    'Requested private site viewing for ready luxury duplex • Pre-approved mortgage',
    'Google Search',
    'Marina Shores Ready Duplex',
    'UK ex-pat corporate partner seeking sea view terrace apartment.'
);
