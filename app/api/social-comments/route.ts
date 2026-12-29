import { NextResponse } from "next/server";
import { getSocialComments, SupabaseUnavailableError } from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export async function GET(request: Request) {
  try {
    const mode = readDataModeFromRequest(request);
    const comments = await getSocialComments(mode);
    return NextResponse.json({ comments, mode });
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
