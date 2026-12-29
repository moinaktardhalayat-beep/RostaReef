import { NextResponse } from "next/server";
import { getActivities, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";
import { weeklyActivityChartData, weeklyKPIs } from "@/lib/mock/chart-data";

function computeWeekly(activities: Array<{ activity_type: string; occurred_at: string }>) {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - 6);
  start.setHours(0, 0, 0, 0);
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const buckets = dayNames.map((day) => ({ day, calls: 0, whatsapp: 0, meetings: 0, followups: 0 }));
  const idx = (d: Date) => (d.getDay() + 6) % 7; // Monday=0 index into Mon-start array
  void idx;
  const byDay = new Map<string, { calls: number; whatsapp: number; meetings: number; followups: number }>();
  for (const a of activities) {
    const d = new Date(a.occurred_at);
    if (Number.isNaN(d.getTime()) || d < start) continue;
    const key = d.toDateString();
    if (!byDay.has(key)) byDay.set(key, { calls: 0, whatsapp: 0, meetings: 0, followups: 0 });
    const b = byDay.get(key)!;
    switch (a.activity_type) {
      case "Call Made": b.calls++; break;
      case "WhatsApp Sent": b.whatsapp++; break;
      case "Meeting Set": b.meetings++; break;
      case "Follow-up Scheduled": b.followups++; break;
    }
  }
  const chart = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => {
    const found = activities
      .map((a) => new Date(a.occurred_at))
      .find((d) => !Number.isNaN(d.getTime()) && dayNames[d.getDay()] === day && d >= start);
    const key = found ? found.toDateString() : "";
    const b = key ? byDay.get(key) : undefined;
    return { day, calls: b?.calls ?? 0, whatsapp: b?.whatsapp ?? 0, meetings: b?.meetings ?? 0, followups: b?.followups ?? 0 };
  });
  const sum = (k: keyof { calls: number; whatsapp: number; meetings: number; followups: number }) =>
    chart.reduce((s, d) => s + d[k], 0);
  return {
    chart,
    kpis: {
      callsMade: sum("calls"),
      whatsappSent: sum("whatsapp"),
      meetingsHeld: sum("meetings"),
      followupsCompleted: sum("followups"),
    },
  };
}

export async function GET(request: Request) {
  try {
    const mode = readDataModeFromRequest(request);
    if (mode === "live") {
      const activities = await getActivities("live");
      const { chart, kpis } = computeWeekly(activities);
      return NextResponse.json({ chart, kpis, mode: "live" });
    }
    return NextResponse.json({ chart: weeklyActivityChartData, kpis: weeklyKPIs, mode: "mock" });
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
