import { NextResponse } from "next/server";
import { leadUpdateSchema } from "@/lib/schemas";
import { updateLead, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const parsed = leadUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const mode = readDataModeFromRequest(request);
    const updated = await updateLead(params.id, parsed.data, mode);
    if (!updated) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }
    return NextResponse.json({ lead: updated, mode });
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
