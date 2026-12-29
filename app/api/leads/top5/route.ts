import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { topLeadsForDate, type ScoringInput } from "@/lib/lead-scoring";
import { readDataModeFromRequest } from "@/lib/data-mode";
import { SupabaseUnavailableError } from "@/lib/server/repository";

export async function GET(request: Request) {
  try {
    const mode = readDataModeFromRequest(request);
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");

    let dateKey: string;
    let targetDate: Date;
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      dateKey = dateParam;
      const [y, m, d] = dateParam.split("-").map(Number);
      targetDate = new Date(Date.UTC(y, m - 1, d));
    } else {
      const now = new Date();
      dateKey = now.toISOString().slice(0, 10);
      targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }

    if (mode === "live") {
      const admin = getSupabaseAdmin();
      if (!admin) {
        throw new SupabaseUnavailableError(
          "Supabase env vars are not configured in live mode"
        );
      }
      try {
        const leadsRes = await admin.from("leads").select("*").limit(200);
        if (leadsRes.error) throw new SupabaseUnavailableError(leadsRes.error.message);

        const leads: ScoringInput[] = (leadsRes.data ?? []).map((row: Record<string, unknown>) => ({
          id: String(row.id),
          name: String(row.name ?? ""),
          preferred_areas: (row.preferred_areas as string[] | null) ?? [],
          budget_min_aed: Number(row.budget_min_aed ?? 0),
          budget_max_aed: Number(row.budget_max_aed ?? 0),
          status: row.status ? String(row.status) : undefined,
          call_made: Boolean(row.call_made),
          meeting_set: Boolean(row.meeting_set),
          followup_required: Boolean(row.followup_required),
          next_followup_at: (row.next_followup_at as string | null) ?? null,
          source: row.source ? String(row.source) : undefined,
          matched_project_name: row.matched_project_name ? String(row.matched_project_name) : undefined,
          created_at: row.created_at ? String(row.created_at) : undefined,
          updated_at: row.updated_at ? String(row.updated_at) : undefined,
          score_reason: row.score_reason ? String(row.score_reason) : undefined,
        }));

        const top3 = topLeadsForDate(leads, targetDate, 3);
        return NextResponse.json(
          { date: dateKey, mode: "live", leads: top3 },
          { headers: { "Cache-Control": "no-store" } }
        );
      } catch (err) {
        if (err instanceof SupabaseUnavailableError) throw err;
        throw new SupabaseUnavailableError(err instanceof Error ? err.message : "Supabase query failed");
      }
    }

    // Mock mode: intentionally serve mock leads (no external project/benchmark data).
    const leads: ScoringInput[] = (await import("@/lib/mock/leads")).initialLeads.map((l) => ({
      id: l.id,
      name: l.name,
      preferred_areas: l.preferred_areas,
      budget_min_aed: l.budget_min_aed,
      budget_max_aed: l.budget_max_aed,
      status: l.status,
      call_made: l.call_made,
      meeting_set: l.meeting_set,
      followup_required: l.followup_required,
      next_followup_at: l.next_followup_at,
      source: l.source,
      matched_project_name: l.matched_project_name,
      created_at: l.created_at,
      updated_at: l.updated_at,
      score_reason: l.score_reason,
    }));
    const top3 = topLeadsForDate(leads, targetDate, 3);
    return NextResponse.json({ date: dateKey, mode: "mock", leads: top3 });
  } catch (err) {
    if (err instanceof SupabaseUnavailableError) {
      return NextResponse.json(
        { error: err.message, code: "SUPABASE_UNAVAILABLE" },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
