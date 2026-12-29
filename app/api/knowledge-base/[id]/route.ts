import { NextResponse } from "next/server";
import { knowledgeBaseUpdateSchema } from "@/lib/schemas";
import {
  updateKnowledgeBaseItem,
  deleteKnowledgeBaseItem,
  SupabaseUnavailableError,
} from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";

export const dynamic = "force-dynamic";

function errorResponse(err: unknown) {
  if (err instanceof SupabaseUnavailableError) {
    return NextResponse.json(
      { error: err.message, code: "SUPABASE_UNAVAILABLE" },
      { status: 503 }
    );
  }
  const message = err instanceof Error ? err.message : "Unknown error";
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = knowledgeBaseUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }
    const mode = readDataModeFromRequest(request);
    const item = await updateKnowledgeBaseItem(params.id, parsed.data, mode);
    if (!item) {
      return NextResponse.json({ error: "Knowledge base item not found" }, { status: 404 });
    }
    return NextResponse.json({ item, mode });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const mode = readDataModeFromRequest(request);
    const deleted = await deleteKnowledgeBaseItem(params.id, mode);
    if (!deleted) {
      return NextResponse.json({ error: "Knowledge base item not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: params.id, mode });
  } catch (err) {
    return errorResponse(err);
  }
}
