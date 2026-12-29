import { NextResponse } from "next/server";
import { commentConvertSchema } from "@/lib/schemas";
import { convertCommentToLead, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const parsed = commentConvertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const mode = readDataModeFromRequest(request);
    const { lead } = await convertCommentToLead(params.id, parsed.data, mode);
    return NextResponse.json({ lead, mode }, { status: 201 });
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
