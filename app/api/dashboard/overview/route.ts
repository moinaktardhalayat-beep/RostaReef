import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { SupabaseUnavailableError } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

/**
 * Live-only overview payload for the CRM Overview Snapshot (Dashboard).
 * Reads `leads` directly from Supabase with the server-side client; returns 503
 * when Supabase is unconfigured and 502 on query errors (no mock data).
 */
export async function GET(): Promise<Response> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured in live mode (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)",
        code: "SUPABASE_UNAVAILABLE",
      },
      { status: 503 }
    );
  }

  try {
    const leads = await admin.from("leads").select("id,status,source").order("created_at", { ascending: false });

    if (leads.error) throw leads.error;

    return NextResponse.json(
      {
        leads: (leads.data ?? []) as unknown as Array<{ id: string; status: string; source: string | null }>,
        // Real-estate project data was removed in Step 1; keep the field so the
        // dashboard snapshot stays compatible until its panels are re-wired.
        projects: [] as Array<{ community: string | null }>,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof SupabaseUnavailableError) {
      return NextResponse.json({ error: err.message, code: "SUPABASE_UNAVAILABLE" }, { status: 503 });
    }
    const message = err instanceof Error ? err.message : "Overview fetch failed";
    return NextResponse.json({ error: message, code: "OVERVIEW_ERROR" }, { status: 502 });
  }
}
