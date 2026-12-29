import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatAED(amount: number): string {
  return formatMoney(amount, "AED");
}

/**
 * Format an amount using the row's OWN currency code. Never invents a default:
 * if currency is null/empty, returns the plain number (no currency label).
 */
export function formatMoney(amount: number, currency?: string | null): string {
  const code = currency?.trim();
  if (!code) return amount.toLocaleString("en-US");
  if (Math.abs(amount) >= 1_000_000) {
    return `${code} ${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(amount) >= 1_000) {
    return `${code} ${(amount / 1_000).toFixed(0)}K`;
  }
  return `${code} ${amount.toLocaleString("en-US")}`;
}

export function formatCurrencyFull(amount: number): string {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("en-US").format(num);
}

export function getLanguageBadgeColor(lang: string): string {
  switch (lang.toLowerCase()) {
    case "hindi":
      return "bg-amber-500/10 text-amber-400 border-amber-500/30";
    case "kannada":
      return "bg-purple-500/10 text-purple-400 border-purple-500/30";
    case "gujarati":
      return "bg-teal-soft0/10 text-emerald-400 border-emerald-500/30";
    case "english":
      return "bg-blue-500/10 text-blue-400 border-blue-500/30";
    default:
      return "bg-zinc-500/10 text-zinc-400 border-zinc-500/30";
  }
}

export type LeadTier = "Hot" | "Warm" | "Cold";

export interface LeadScore {
  score: number;
  tier: LeadTier;
  reason: string;
}

export const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Qualified",
  "Viewing Booked",
  "Negotiation",
  "Closed Won",
  "Closed Lost",
  "Call Made",
  "Meeting Set",
  "Follow-up Required",
  "Hot",
  "Closed",
  "Lost",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

const STATUS_PROGRESS: Record<string, number> = {
  New: 10,
  Contacted: 25,
  Qualified: 45,
  "Viewing Booked": 65,
  Negotiation: 80,
  "Closed Won": 100,
  "Closed Lost": 0,
  "Call Made": 25,
  "Meeting Set": 65,
  "Follow-up Required": 45,
  Hot: 80,
  Closed: 100,
  Lost: 0,
};

const INTENT_SIGNALS: Array<{ label: string; points: number }> = [
  { label: "buyer type set", points: 8 },
  { label: "budget range set", points: 15 },
  { label: "property focus set", points: 6 },
  { label: "preferred areas set", points: 8 },
  { label: "recency (created within 7d)", points: 12 },
  { label: "recency (created within 30d)", points: 6 },
  { label: "phone on file", points: 10 },
  { label: "email on file", points: 8 },
  { label: "language set", points: 4 },
];

function recencyPoints(createdAt?: string | null): number | null {
  if (!createdAt) return null;
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return null;
  const days = (Date.now() - created.getTime()) / 86_400_000;
  if (days < 0) return null;
  if (days <= 7) return 12;
  if (days <= 30) return 6;
  return 0;
}

/**
 * Deterministic lead score (0-100) with a short human-readable reason.
 * Used by the Leads table and detail drawer; stored lead_score remains the
 * source of truth for sorting when present.
 */
export function scoreLead(lead: {
  budget_min_aed?: number | null;
  budget_max_aed?: number | null;
  buyer_type?: string | null;
  property_focus?: string | null;
  preferred_areas?: string[] | null;
  preferred_language?: string | null;
  phone?: string | null;
  email?: string | null;
  status?: string | null;
  created_at?: string | null;
  lead_score?: number | null;
}): LeadScore {
  const reasons: string[] = [];
  let score = 0;

  const add = (points: number, label: string) => {
    score += points;
    reasons.push(label);
  };

  const hasBudget =
    (typeof lead.budget_min_aed === "number" && lead.budget_min_aed > 0) ||
    (typeof lead.budget_max_aed === "number" && lead.budget_max_aed > 0);
  if (hasBudget) add(15, "budget range set");

  if (lead.buyer_type) add(8, "buyer type set");
  if (lead.property_focus) add(6, "property focus set");
  if (lead.preferred_areas && lead.preferred_areas.length > 0) add(8, "preferred areas set");
  if (lead.preferred_language) add(4, "language set");

  const recency = recencyPoints(lead.created_at);
  if (recency !== null) add(recency, recency >= 12 ? "recency (created within 7d)" : "recency (created within 30d)");

  if (lead.phone && lead.phone !== "+0000000000") add(10, "phone on file");
  if (lead.email && lead.email.trim() !== "") add(8, "email on file");

  const storedScore = typeof lead.lead_score === "number" ? lead.lead_score : null;
  const statusProgress = STATUS_PROGRESS[lead.status ?? ""] ?? null;

  // Blend stored score with deterministic signals so table sort matches the
  // displayed value; stored score wins when it is meaningful.
  let total: number;
  if (typeof storedScore === "number" && storedScore > 0 && statusProgress !== null) {
    total = Math.round(storedScore * 0.5 + Math.min(100, score + statusProgress) * 0.5);
  } else {
    total = Math.min(100, Math.round(score + (statusProgress ?? 0)));
  }

  const tier: LeadTier = total >= 70 ? "Hot" : total >= 40 ? "Warm" : "Cold";
  const reason = total === 0
    ? "No signals yet — add budget, contact info, or activity."
    : `${reasons.slice(0, 3).join(", ")}${reasons.length > 3 ? `, +${reasons.length - 3} more` : ""}`;

  return { score: total, tier, reason };
}

export function getStatusBadgeColor(status: string): string {
  switch (status.toLowerCase()) {
    case "hot":
      return "bg-rose-500/15 text-rose-400 border-rose-500/30 animate-pulse";
    case "meeting set":
      return "bg-teal-soft0/15 text-emerald-400 border-emerald-500/30";
    case "follow-up required":
      return "bg-amber-500/15 text-amber-400 border-amber-500/30";
    case "call made":
      return "bg-sky-500/15 text-sky-400 border-sky-500/30";
    case "new":
      return "bg-indigo-500/15 text-indigo-400 border-indigo-500/30";
    case "closed":
      return "bg-teal-500/15 text-teal-300 border-teal-500/30";
    case "lost":
      return "bg-zinc-600/20 text-zinc-400 border-zinc-600/30";
    default:
      return "bg-zinc-500/15 text-zinc-300 border-zinc-500/30";
  }
}
