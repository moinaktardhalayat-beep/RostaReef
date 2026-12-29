import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { mockSocialMetrics } from "@/lib/mock/social-data";
import { readDataModeFromRequest } from "@/lib/data-mode";
import { SupabaseUnavailableError } from "@/lib/server/repository";

export async function GET(request: Request) {
  try {
    const mode = readDataModeFromRequest(request);
    if (mode === "live") {
      const admin = getSupabaseAdmin();
      if (!admin) throw new SupabaseUnavailableError("Supabase env vars are not configured in live mode");
      const { data, error } = await admin.from("social_metrics_daily").select("*").order("date", { ascending: false });
      if (error) throw new SupabaseUnavailableError(error.message);
      return NextResponse.json({ metrics: data ?? [], mode: "live" });
    }
    return NextResponse.json({ metrics: mockSocialMetrics, mode: "mock" });
  } catch (err) {
    if (err instanceof SupabaseUnavailableError) {
      return NextResponse.json({ error: err.message, code: "SUPABASE_UNAVAILABLE" }, { status: 503 });
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
