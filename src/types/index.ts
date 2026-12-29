export type PreferredLanguage = 'English' | 'Hindi' | 'Kannada' | 'Gujarati' | 'Other';
export type BuyerType = 'Investor' | 'End-User';
export type LeadFocus = 'Inbound' | 'Outbound';
export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Qualified'
  | 'Viewing Booked'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost'
  | 'Call Made'
  | 'Meeting Set'
  | 'Follow-up Required'
  | 'Hot'
  | 'Closed'
  | 'Lost';
export type CallPermission = 'none' | 'requested' | 'temporary' | 'permanent';

export type ActivityType =
  | 'Call Made'
  | 'WhatsApp Sent'
  | 'Meeting Set'
  | 'Follow-up Scheduled'
  | 'Site Visit'
  | 'Note'
  | 'Call'
  | 'WhatsApp'
  | 'Meeting'
  | 'Follow-up';

export interface Activity {
  id: string;
  lead_id: string;
  activity_type: ActivityType;
  outcome?: string;
  notes?: string;
  occurred_at: string;
  created_at: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  preferred_language: PreferredLanguage;
  buyer_type: BuyerType;
  property_focus: LeadFocus;
  budget_min_aed: number;
  budget_max_aed: number;
  preferred_areas: string[];
  status: LeadStatus;
  call_made: boolean;
  meeting_set: boolean;
  followup_required: boolean;
  next_followup_at?: string | null;
  whatsapp_call_permission: CallPermission;
  lead_score: number;
  score_reason?: string;
  source: string;
  matched_project_name?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  // relations
  activities?: Activity[];
  recent_transcript?: string;
}

export interface AdMetricDaily {
  id: string;
  platform: 'meta' | 'google';
  campaign_name: string;
  spend_aed: number;
  impressions: number;
  clicks: number;
  leads_count: number;
  date: string;
  status?: string | null;
  currency?: string | null;
  created_at: string;
}

export interface SocialMetricDaily {
  id: string;
  platform: 'instagram' | 'youtube' | 'tiktok';
  views: number;
  likes: number;
  comments_total: number;
  shares: number;
  followers: number;
  date: string;
  created_at: string;
}

export interface SocialComment {
  id: string;
  platform: 'instagram' | 'youtube' | 'tiktok';
  post_title: string;
  author_handle: string;
  comment_text: string;
  detected_language: string;
  is_high_intent: boolean;
  intent_score: number;
  intent_reason: string;
  converted_lead_id?: string | null;
  created_at: string;
}

export type KnowledgeBaseCategory = 'pricing' | 'service' | 'faq' | 'case_study' | 'quote_rule';
export type BillingType = 'one_time' | 'monthly' | 'usage' | 'variable' | 'custom';

export interface KnowledgeBaseItem {
  id: string;
  category: KnowledgeBaseCategory;
  title: string;
  content: string;
  price_aed: number | null;
  billing_type: BillingType | null;
  typical_market_aed: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AgentMessage {
  id: string;
  lead_id: string;
  channel: 'whatsapp' | 'voice_call';
  direction: 'inbound' | 'outbound';
  language: string;
  transcript: string;
  summary: string;
  recording_url?: string | null;
  created_at: string;
}

export interface AdCampaignPlan {
  id: string;
  target_community: string;
  budget_aed: number;
  objective: string;
  brief_json: {
    target_languages?: string[];
    hook_angle?: string;
    target_audiences?: string[];
    suggested_headlines?: string[];
    call_to_action?: string;
    [key: string]: unknown;
  };
  status: string;
  created_at: string;
}
