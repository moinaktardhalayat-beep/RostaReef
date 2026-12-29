import { NextResponse } from "next/server";
import { knowledgeBaseCreateSchema } from "@/lib/schemas";
import {
  getKnowledgeBase,
  createKnowledgeBaseItem,
  SupabaseUnavailableError,
} from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const mode = readDataModeFromRequest(request);
    const items = await getKnowledgeBase(mode);
    return NextResponse.json({ items, mode }, { headers: { "Cache-Control": "no-store" } });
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
    const body = await request.json().catch(() => null);
    const parsed = knowledgeBaseCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const mode = readDataModeFromRequest(request);
    const item = await createKnowledgeBaseItem(parsed.data, mode);
    return NextResponse.json({ item, mode }, { status: 201 });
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
