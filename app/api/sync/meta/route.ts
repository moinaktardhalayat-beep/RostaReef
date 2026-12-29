import { NextResponse } from "next/server";
import { syncMetaAdMetrics } from "@/lib/services/meta";
import { upsertAdMetrics, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export async function POST(request: Request) {
  const mode = readDataModeFromRequest(request);

  if (mode === "mock") {
    return NextResponse.json({
      mode: "mock",
      synced: 0,
      message: "Switch to Live mode to sync Meta Ads",
    });
  }

  try {
    const result = await syncMetaAdMetrics();

    if (result.mode === "demo" || result.data.length === 0) {
      return NextResponse.json(
        { error: result.error?.message ?? "META_ACCESS_TOKEN / META_AD_ACCOUNT_ID are not configured or Meta returned no insights" },
        { status: 502 }
      );
    }

    try {
      const { synced } = await upsertAdMetrics(result.data, "live");
      return NextResponse.json({
        mode: "live",
        synced,
        currency: result.currency,
        campaigns: result.data,
        message: `Synced ${synced} campaign(s) from Meta.`,
      });
    } catch (err) {
      if (err instanceof SupabaseUnavailableError) {
        return NextResponse.json(
          { error: err.message, code: "SUPABASE_UNAVAILABLE" },
          { status: 503 }
        );
      }
      throw err;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Meta sync failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
