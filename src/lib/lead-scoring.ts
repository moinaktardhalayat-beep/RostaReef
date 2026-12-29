export interface ScoreResult {
  score: number;
  reason: string;
}

export interface ScoringInput {
  id: string;
  name: string;
  preferred_areas?: string[];
  budget_min_aed: number;
  budget_max_aed: number;
  status?: string;
  call_made?: boolean;
  meeting_set?: boolean;
  followup_required?: boolean;
  next_followup_at?: string | null;
  source?: string;
  matched_project_name?: string;
  created_at?: string;
  updated_at?: string;
  score_reason?: string;
}

function toDate(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function diffInHours(a: Date, b: Date): number {
  return Math.abs(a.getTime() - b.getTime()) / (1000 * 60 * 60);
}

/**
 * Deterministic lead scoring from lead attributes alone for a given target date.
 * Weights: source/intent (30), recency (20), follow-up timing (25),
 * budget & engagement signals (25). Clamped to 0–100.
 */
export function scoreLeadForDate(lead: ScoringInput, targetDate: Date): ScoreResult {
  const reasons: string[] = [];
  let score = 0;

  // 1) Source / intent weight (up to 30)
  const source = (lead.source ?? "").toLowerCase();

  let intent = 0;
  if (source.includes("comment") || source.includes("radar") || source.includes("high-intent")) {
    intent = 30;
    reasons.push("High-intent social comment lead");
  } else if (source.includes("whatsapp")) {
    intent = 24;
    reasons.push("WhatsApp inquiry lead");
  } else if (source.includes("meta") || source.includes("instagram") || source.includes("google")) {
    intent = 18;
    reasons.push("Paid/ad-sourced lead");
  } else if (lead.call_made || lead.meeting_set) {
    intent = 16;
    reasons.push("Engaged lead (call/meeting)");
  } else {
    intent = 8;
    reasons.push("Direct inquiry lead");
  }
  score += intent;

  // 2) Recency weight (up to 20) — last 24–48h bonus
  const updated = toDate(lead.updated_at) ?? toDate(lead.created_at);
  if (updated) {
    const ageHours = diffInHours(updated, targetDate);
    if (ageHours <= 24) {
      score += 20;
      reasons.push("Active in last 24h");
    } else if (ageHours <= 48) {
      score += 14;
      reasons.push("Active within 48h");
    } else if (ageHours <= 168) {
      score += 6;
      reasons.push("Recent activity within a week");
    } else {
      score += 2;
      reasons.push("Older lead");
    }
  } else {
    score += 6;
    reasons.push("No activity timestamp");
  }

  // 3) Follow-up timing relative to targetDate (up to 25)
  const nextFollow = toDate(lead.next_followup_at);
  if (nextFollow) {
    const diffDays = (targetDate.getTime() - nextFollow.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays >= 0 && diffDays <= 1) {
      score += 25;
      reasons.push("Follow-up due today");
    } else if (diffDays > 1) {
      // Future follow-up — modest credit for scheduled engagement
      score += 12;
      reasons.push("Follow-up scheduled");
    } else {
      const overdueDays = Math.abs(diffDays);
      if (overdueDays <= 2) {
        score += 22;
        reasons.push(`Follow-up overdue ${Math.round(overdueDays * 24)}h`);
      } else {
        score += 14;
        reasons.push(`Follow-up significantly overdue (${Math.round(overdueDays)}d)`);
      }
    }
  } else if (lead.followup_required) {
    score += 10;
    reasons.push("Follow-up required (no date set)");
  } else {
    score += 6;
    reasons.push("No follow-up needed");
  }

  // 4) Budget & engagement signals (up to 25)
  let matchBonus = 0;
  const maxBudget = lead.budget_max_aed ?? 0;

  if (lead.matched_project_name) {
    matchBonus += 6;
    reasons.push(`Matched requirement: ${lead.matched_project_name}`);
  }

  if ((lead.preferred_areas ?? []).length > 0) {
    matchBonus += 4;
    reasons.push(`Preferred area: ${(lead.preferred_areas ?? []).slice(0, 2).join(", ")}`);
  }

  if (lead.call_made) matchBonus += 3;
  if (lead.meeting_set) matchBonus += 4;

  if (maxBudget >= 3_000_000) {
    matchBonus += 8;
    reasons.push("Luxury budget (AED 3M+)");
  } else if (maxBudget >= 1_500_000) {
    matchBonus += 5;
  } else if (maxBudget > 0) {
    matchBonus += 2;
  }

  score += Math.min(matchBonus, 25);

  // Status tie-breaker (small)
  if (lead.status === "Hot") score += 3;
  else if (lead.status === "Meeting Set") score += 2;

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const reason = reasons.join(" • ") || "Active lead";

  return { score: finalScore, reason };
}

export function topLeadsForDate(
  leads: ScoringInput[],
  targetDate: Date,
  limit = 5
): Array<ScoringInput & ScoreResult> {
  return leads
    .map((lead) => ({ lead, result: scoreLeadForDate(lead, targetDate) }))
    .sort((a, b) => b.result.score - a.result.score)
    .slice(0, limit)
    .map(({ lead, result }) => ({ ...lead, score: result.score, reason: result.reason }));
}
