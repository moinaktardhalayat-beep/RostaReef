import { NextResponse } from "next/server";
import { leadCreateSchema } from "@/lib/schemas";
import { createLead, getLeads, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export async function GET(request: Request) {
  try {
    const mode = readDataModeFromRequest(request);
    const leads = await getLeads(mode);
    return NextResponse.json({ leads, mode });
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
    const parsed = leadCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const mode = readDataModeFromRequest(request);
    const lead = await createLead(parsed.data, mode);
    return NextResponse.json({ lead, mode }, { status: 201 });
  } catch (err) {
    const isUnavailable = err instanceof Error && err.name === "SupabaseUnavailableError";
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error", code: isUnavailable ? "SUPABASE_UNAVAILABLE" : undefined },
      { status: isUnavailable ? 503 : 500 }
    );
  }
}
