import { NextResponse } from "next/server";
import { getActivities, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export const dynamic = "force-dynamic";

/**
 * Lead activity timeline. Follows the Live/Demo data mode cookie:
 * Live reads Supabase (503 on failure), Demo reads the in-memory store.
 */
export async function GET(
  request: Request,
  context: { params: { id: string } }
): Promise<Response> {
  try {
    const { id } = context.params;
    const mode = readDataModeFromRequest(request);
    const all = await getActivities(mode);
    const activities = all.filter((activity) => activity.lead_id === id);
    return NextResponse.json(
      { activities, mode },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof SupabaseUnavailableError) {
      return NextResponse.json(
        { error: err.message, code: "SUPABASE_UNAVAILABLE" },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Failed to load activities";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
