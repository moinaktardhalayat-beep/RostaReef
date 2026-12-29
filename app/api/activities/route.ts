import { NextResponse } from "next/server";
import { activityCreateSchema } from "@/lib/schemas";
import { createActivity, getActivities, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export async function GET(request: Request) {
  try {
    const mode = readDataModeFromRequest(request);
    const activities = await getActivities(mode);
    return NextResponse.json({ activities, mode });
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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = activityCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const mode = readDataModeFromRequest(request);
    const activity = await createActivity(parsed.data, mode);
    return NextResponse.json({ activity, mode }, { status: 201 });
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
