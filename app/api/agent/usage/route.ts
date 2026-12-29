import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "Supabase is not configured in live mode", code: "SUPABASE_UNAVAILABLE" },
        { status: 503 }
      );
    }

    const { data: logs, error } = await admin
      .from("ai_usage_logs")
      .select("id, provider, operation, model, units, cost_amount, currency, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw new Error(error.message);

    const rows = (logs ?? []) as Array<{
      id: string;
      provider: string;
      operation: string;
      model: string | null;
      units: number | null;
      cost_amount: number | null;
      currency: string;
      created_at: string;
    }>;

    const byCurrency: Record<string, number> = { INR: 0, USD: 0 };
    const byProvider: Record<string, { count: number; cost: number; currency: string }> = {};

    for (const row of rows) {
      const cost = Number(row.cost_amount ?? 0) || 0;
      byCurrency[row.currency] = (byCurrency[row.currency] ?? 0) + cost;
      const provider = row.provider ?? "unknown";
      if (!byProvider[provider]) byProvider[provider] = { count: 0, cost: 0, currency: row.currency };
      byProvider[provider].count += 1;
      byProvider[provider].cost += cost;
      if (byProvider[provider].cost === cost && row.currency !== byProvider[provider].currency) {
        byProvider[provider].currency = row.currency;
      }
    }

    const groupedByProvider = Object.entries(byProvider).map(([provider, agg]) => ({
      provider,
      count: agg.count,
      cost: agg.cost,
      currency: agg.currency,
    }));

    return NextResponse.json({
      totals: {
        INR: byCurrency.INR ?? 0,
        USD: byCurrency.USD ?? 0,
      },
      logs: rows.slice(0, 50),
      byProvider: groupedByProvider,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load usage";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

type UsagePost = {
  provider?: string;
  operation?: string;
  duration_seconds?: number;
  cost_amount?: number;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as UsagePost;
    if (body?.provider !== "sarvam") {
      return NextResponse.json({ error: 'provider must be "sarvam"' }, { status: 400 });
    }
    const currency = "USD";
    const cost = Number(body.cost_amount ?? 0);
    const duration = Number(body.duration_seconds ?? 0);
    if (!Number.isFinite(cost) || cost < 0) {
      return NextResponse.json({ error: "cost_amount must be a non-negative number" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "Supabase is not configured in live mode", code: "SUPABASE_UNAVAILABLE" },
        { status: 503 }
      );
    }

    const { error } = await admin.from("ai_usage_logs").insert({
      provider: "sarvam",
      operation: body.operation ?? "tts",
      model: null,
      units: duration > 0 ? duration : null,
      cost_amount: cost,
      currency: "INR",
    });
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to log usage";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
