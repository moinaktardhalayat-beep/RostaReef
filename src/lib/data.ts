"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let supabaseClient: SupabaseClient | null = null;

if (supabaseUrl && supabaseAnonKey) {
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
}

export { supabaseClient };
export { formatAED, getStatusBadgeColor, getLanguageBadgeColor } from "@/lib/utils";

/**
 * Deterministic lead scoring formula:
 * score = intent_weight + recency_weight + overdue_followup_weight + budget_match
 */
export function calculateLeadScore(lead: {
  status: string;
  call_made: boolean;
  next_followup_at?: string | null;
  budget_max_aed: number;
  whatsapp_call_permission: string;
  score_reason?: string;
}): { score: number; reason: string } {
  let score = 50;
  const reasons: string[] = [];

  // Intent weight
  if (lead.status === "Hot") {
    score += 25; reasons.push("Hot status");
  } else if (lead.status === "Meeting Set") {
    score += 20; reasons.push("Meeting confirmed");
  } else if (lead.call_made) {
    score += 10; reasons.push("Call connected");
  }

  // Overdue / recency weight
  if (lead.next_followup_at) {
    const followupDate = new Date(lead.next_followup_at).getTime();
    const now = Date.now();
    if (followupDate < now) {
      const overdueHours = Math.round((now - followupDate) / (1000 * 60 * 60));
      if (overdueHours > 24) {
        score += 15; reasons.push(`Follow-up overdue ${Math.round(overdueHours / 24)}d`);
      } else {
        score += 12; reasons.push(`Follow-up overdue ${overdueHours}h`);
      }
    }
  }

  // Budget match
  const maxBudget = lead.budget_max_aed || 0;
  if (maxBudget >= 3_000_000) {
    score += 10; reasons.push("Luxury budget (AED 3M+)");
  } else if (maxBudget >= 1_500_000) {
    score += 5; reasons.push("Prime budget (AED 1.5M+)");
  }

  // WhatsApp call permission
  if (lead.whatsapp_call_permission === "permanent") {
    score += 5;
    reasons.push("Permanent WhatsApp permission");
  }

  const finalScore = Math.min(100, Math.max(0, score));
  const oneLineReason = lead.score_reason || reasons.join(" • ") || "Active inquiry";
  return { score: finalScore, reason: oneLineReason };
}

export function getTop5Leads(leads: any[]): any[] {
  return [...leads].sort((a: any, b: any) => b.lead_score - a.lead_score).slice(0, 5);
}