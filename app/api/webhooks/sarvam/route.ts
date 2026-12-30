import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { leadStatusSchema } from "@/lib/schemas";
import { LEAD_STATUSES } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED_LEAD_STATUSES = [...LEAD_STATUSES] as readonly string[];

const STATUS_RANK: Record<string, number> = {
  New: 1,
  Contacted: 2,
  "Call Made": 3,
  "Follow-up Required": 3,
  Qualified: 4,
  Hot: 5,
  "Meeting Set": 6,
  "Viewing Booked": 6,
  Negotiation: 7,
  Closed: 8,
  "Closed Won": 8,
  Lost: 0,
  "Closed Lost": 0,
};

const STATUS_SYNONYMS: Record<string, string> = {
  completed: "Call Made",
  complete: "Call Made",
  "call completed": "Call Made",
  "call made": "Call Made",
  answered: "Contacted",
  connected: "Contacted",
  contacted: "Contacted",
  interested: "Qualified",
  qualified: "Qualified",
  hot: "Hot",
  meeting: "Meeting Set",
  "meeting set": "Meeting Set",
  "viewing booked": "Viewing Booked",
  booked: "Viewing Booked",
  appointment: "Meeting Set",
  "no answer": "Follow-up Required",
  missed: "Follow-up Required",
  voicemail: "Follow-up Required",
  busy: "Follow-up Required",
  failed: "Follow-up Required",
  "not interested": "Closed Lost",
  "closed lost": "Closed Lost",
  lost: "Lost",
  won: "Closed Won",
  converted: "Closed Won",
  "closed won": "Closed Won",
  closed: "Closed",
  new: "New",
  negotiation: "Negotiation",
  "follow-up required": "Follow-up Required",
  "follow up required": "Follow-up Required",
  "followup required": "Follow-up Required",
};

// Live DB constraint can be stricter than the app schema. Coerce to a status the
// current live leads_status_check accepts, while keeping intent.
const LIVE_SAFE_STATUS: Record<string, string> = {
  New: "New",
  Contacted: "Call Made",
  Qualified: "Hot",
  "Viewing Booked": "Meeting Set",
  Negotiation: "Hot",
  "Closed Won": "Closed",
  "Closed Lost": "Lost",
  "Call Made": "Call Made",
  "Meeting Set": "Meeting Set",
  "Follow-up Required": "Follow-up Required",
  Hot: "Hot",
  Closed: "Closed",
  Lost: "Lost",
};

const NAME_ALIASES = [
  "name",
  "caller_name",
  "contact_name",
  "full_name",
  "lead_name",
  "customer_name",
  "callerName",
  "contactName",
];

const PHONE_ALIASES = [
  "phone",
  "caller_phone",
  "from_number",
  "whatsapp_number",
  "phone_number",
  "callerPhone",
  "fromNumber",
  "whatsappNumber",
  "mobile",
  "contact_phone",
  "number",
  "msisdn",
];

const EMAIL_ALIASES = [
  "email",
  "caller_email",
  "contact_email",
  "email_address",
  "mail",
];

const BUSINESS_ALIASES = [
  "business",
  "company",
  "business_name",
  "company_name",
  "organization",
  "organisation",
  "firm",
];

const SUMMARY_ALIASES = [
  "summary",
  "notes",
  "call_summary",
  "lead_pain_point",
  "pain_point",
  "painPoint",
  "description",
  "outcome_notes",
  "call_notes",
  "summary_text",
  "remark",
  "remarks",
];

const TRANSCRIPT_ALIASES = [
  "transcript",
  "call_transcript",
  "conversation_transcript",
  "transcript_text",
  "full_transcript",
  "transcription",
];

const DURATION_ALIASES = [
  "duration_seconds",
  "durationSeconds",
  "duration",
  "call_duration",
  "call_duration_seconds",
  "duration_sec",
  "duration_secs",
];

const STATUS_ALIASES = [
  "status",
  "outcome",
  "call_status",
  "call_outcome",
  "result",
  "disposition",
  "lead_status",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectCandidates(root: Record<string, unknown>): Record<string, unknown>[] {
  const result: Record<string, unknown>[] = [];
  const seen = new Set<Record<string, unknown>>();
  const knownKeys = ["data", "call", "variables", "extracted_data", "payload", "result", "call_data", "details"];

  const visit = (obj: Record<string, unknown>, depth: number) => {
    if (seen.has(obj)) return;
    seen.add(obj);
    result.push(obj);
    if (depth <= 0) return;
    for (const key of knownKeys) {
      const value = obj[key];
      if (isRecord(value)) visit(value, depth - 1);
    }
  };

  visit(root, 2);
  return result;
}

function getString(candidates: Record<string, unknown>[], aliases: string[]): string | undefined {
  for (const candidate of candidates) {
    for (const alias of aliases) {
      const value = candidate[alias];
      if (typeof value === "string" && value.trim()) return value.trim();
      if (typeof value === "number" && Number.isFinite(value)) return String(value);
    }
  }
  return undefined;
}

function getNumber(candidates: Record<string, unknown>[], aliases: string[]): number | undefined {
  for (const candidate of candidates) {
    for (const alias of aliases) {
      const value = candidate[alias];
      if (typeof value === "number" && Number.isFinite(value)) return value;
      if (typeof value === "string" && value.trim()) {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  return undefined;
}

function mapStatus(raw?: string): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim().toLowerCase();
  if (!value) return undefined;

  const direct = ALLOWED_LEAD_STATUSES.find((status) => status.toLowerCase() === value);
  if (direct) return direct;

  if (STATUS_SYNONYMS[value]) return STATUS_SYNONYMS[value];

  if (value.includes("no answer") || value.includes("missed") || value.includes("voicemail")) {
    return "Follow-up Required";
  }
  if (value.includes("not interest") || value.includes("lost")) return "Closed Lost";
  if (value.includes("interest") || value.includes("qualif")) return "Qualified";
  if (value.includes("meeting") || value.includes("book") || value.includes("appoint")) {
    return "Meeting Set";
  }
  if (value.includes("won") || value.includes("convert")) return "Closed Won";
  if (value.includes("complete") || value.includes("answered") || value.includes("connect")) {
    return "Call Made";
  }
  if (value.includes("follow")) return "Follow-up Required";

  return undefined;
}

function shouldMoveForward(current: string | null | undefined, next: string): boolean {
  if (!current) return true;
  if (current === next) return true;

  const terminal = next === "Closed Won" || next === "Closed" || next === "Lost" || next === "Closed Lost";
  if (terminal && current !== "Closed Won" && current !== "Closed") return true;

  const currentRank = STATUS_RANK[current] ?? 0;
  const nextRank = STATUS_RANK[next] ?? 0;
  return nextRank > currentRank;
}

function isAuthorized(request: Request): boolean {
  const secret = process.env.SARVAM_WEBHOOK_SECRET?.trim();
  if (!secret) return true;

  const headerSecret = request.headers.get("x-sarvam-secret")?.trim();
  if (headerSecret && headerSecret === secret) return true;

  const authorization = request.headers.get("authorization")?.trim() ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (match && match[1].trim() === secret) return true;

  return false;
}

export async function GET() {
  return NextResponse.json({ ok: true, webhook: "sarvam" });
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isRecord(parsedBody)) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const candidates = collectCandidates(parsedBody);

  const name = getString(candidates, NAME_ALIASES);
  const phone = getString(candidates, PHONE_ALIASES);
  const email = getString(candidates, EMAIL_ALIASES);
  const business = getString(candidates, BUSINESS_ALIASES);
  const summary = getString(candidates, SUMMARY_ALIASES);
  const transcript = getString(candidates, TRANSCRIPT_ALIASES);
  const durationSeconds = getNumber(candidates, DURATION_ALIASES);
  const statusRaw = getString(candidates, STATUS_ALIASES);

  if (!phone && !name && !email) {
    return NextResponse.json(
      { error: "Missing required lead identifier (phone, name, or email)" },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase is not configured in live mode", code: "SUPABASE_UNAVAILABLE" },
      { status: 503 }
    );
  }

  const mappedStatus = mapStatus(statusRaw);
  const safeStatus = mappedStatus ? LIVE_SAFE_STATUS[mappedStatus] ?? mappedStatus : undefined;
  const validatedStatus =
    safeStatus && leadStatusSchema.safeParse(safeStatus).success ? safeStatus : undefined;

  const leadName = name?.trim() || phone?.trim() || email?.trim() || "Sarvam Voice Lead";
  const leadPhone = phone?.trim() || "";

  const noteParts: string[] = [];
  if (summary) noteParts.push(summary);
  if (business) noteParts.push(`Business: ${business}`);
  const incomingNote = noteParts.join("\n").trim();

  try {
    // Look for an existing lead by phone (live mode only).
    let existing: Record<string, unknown> | null = null;
    if (leadPhone) {
      const { data, error } = await admin
        .from("leads")
        .select("*")
        .eq("phone", leadPhone)
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      existing = (data as Record<string, unknown> | null) ?? null;
    }

    if (existing) {
      const existingId = String(existing.id);
      const patch: Record<string, unknown> = {
        source: "Sarvam Voice",
        updated_at: new Date().toISOString(),
      };

      if (leadName && (!existing.name || String(existing.name).trim() === "")) {
        patch.name = leadName;
      } else if (name?.trim()) {
        patch.name = name.trim();
      }

      if (email) {
        patch.email = email;
      }

      if (incomingNote) {
        const existingNotes = typeof existing.notes === "string" ? existing.notes.trim() : "";
        patch.notes = existingNotes
          ? `${existingNotes}\n\n[Sarvam Voice] ${incomingNote}`
          : incomingNote;
      }

      const currentStatus = typeof existing.status === "string" ? existing.status : null;
      if (validatedStatus && shouldMoveForward(currentStatus, validatedStatus)) {
        patch.status = validatedStatus;
      }

      const { data: updated, error: updateError } = await admin
        .from("leads")
        .update(patch)
        .eq("id", existingId)
        .select()
        .single();
      if (updateError) throw new Error(updateError.message);
      if (!updated) throw new Error("Supabase returned no data");

      const leadId = String((updated as Record<string, unknown>).id ?? existingId);

      const transcriptPreview = transcript ? transcript.slice(0, 500) : "";
      const activityNotes = [
        summary ? `Summary: ${summary}` : null,
        business ? `Business: ${business}` : null,
        durationSeconds != null ? `Duration: ${durationSeconds}s` : null,
        transcript ? `Transcript: ${transcriptPreview}` : null,
      ]
        .filter(Boolean)
        .join("\n");

      const { error: activityError } = await admin.from("activities").insert({
        lead_id: leadId,
        activity_type: "Call Made",
        outcome: statusRaw || validatedStatus || "Call completed",
        notes: activityNotes || null,
        occurred_at: new Date().toISOString(),
      });
      if (activityError) throw new Error(activityError.message);

      return NextResponse.json({ ok: true, action: "updated", leadId }, { status: 200 });
    }

    const insertPayload: Record<string, unknown> = {
      name: leadName,
      phone: leadPhone,
      email: email ?? null,
      preferred_language: "English",
      buyer_type: "Investor",
      property_focus: "Off-Plan",
      budget_min_aed: 0,
      budget_max_aed: 0,
      preferred_areas: [],
      status: validatedStatus ?? "New",
      call_made: false,
      meeting_set: false,
      followup_required: true,
      whatsapp_call_permission: "none",
      source: "Sarvam Voice",
      matched_project_name: null,
      notes: incomingNote || null,
      lead_score: 0,
    };

    const { data: inserted, error: insertError } = await admin
      .from("leads")
      .insert(insertPayload)
      .select()
      .single();
    if (insertError) throw new Error(insertError.message);
    if (!inserted) throw new Error("Supabase returned no data");

    const leadId = String((inserted as Record<string, unknown>).id);

    const transcriptPreview = transcript ? transcript.slice(0, 500) : "";
    const activityNotes = [
      summary ? `Summary: ${summary}` : null,
      business ? `Business: ${business}` : null,
      durationSeconds != null ? `Duration: ${durationSeconds}s` : null,
      transcript ? `Transcript: ${transcriptPreview}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const { error: activityError } = await admin.from("activities").insert({
      lead_id: leadId,
      activity_type: "Call Made",
      outcome: statusRaw || validatedStatus || "Call completed",
      notes: activityNotes || null,
      occurred_at: new Date().toISOString(),
    });
    if (activityError) throw new Error(activityError.message);

    return NextResponse.json({ ok: true, action: "created", leadId }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook processing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}