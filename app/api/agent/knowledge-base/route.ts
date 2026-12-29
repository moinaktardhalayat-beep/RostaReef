import { NextResponse } from "next/server";
import {
  KNOWLEDGE_BASE_CATEGORIES,
  searchKnowledgeBase,
  SupabaseUnavailableError,
} from "@/lib/server/repository";
import { readDataModeFromRequest } from "@/lib/data-mode";
import type { KnowledgeBaseCategory } from "@/types";

export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string;
  category?: KnowledgeBaseCategory;
  activeOnly: boolean;
};

function parseActiveOnly(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  }
  return true;
}

function parseSearchParams(input: {
  q?: unknown;
  category?: unknown;
  active_only?: unknown;
  activeOnly?: unknown;
}): { params: SearchParams; error?: string } {
  const q = typeof input.q === "string" ? input.q.trim() : undefined;

  let category: KnowledgeBaseCategory | undefined;
  if (typeof input.category === "string" && input.category.trim()) {
    const raw = input.category.trim() as KnowledgeBaseCategory;
    if (!KNOWLEDGE_BASE_CATEGORIES.includes(raw)) {
      return {
        params: { q, activeOnly: true },
        error: `Invalid category. Allowed: ${KNOWLEDGE_BASE_CATEGORIES.join(", ")}`,
      };
    }
    category = raw;
  }

  const activeOnly = parseActiveOnly(input.active_only ?? input.activeOnly ?? "true");
  return { params: { q, category, activeOnly } };
}

async function handleSearch(
  params: SearchParams,
  request: Request
): Promise<Response> {
  try {
    const mode = readDataModeFromRequest(request);
    const items = await searchKnowledgeBase(params, mode);
    return NextResponse.json(
      { items, total: items.length, mode },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof SupabaseUnavailableError) {
      return NextResponse.json(
        { error: err.message, code: "SUPABASE_UNAVAILABLE" },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Knowledge Base search failed";
    return NextResponse.json({ error: message, code: "KNOWLEDGE_BASE_ERROR" }, { status: 502 });
  }
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const parsed = parseSearchParams({
    q: url.searchParams.get("q") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    active_only: url.searchParams.get("active_only") ?? undefined,
  });
  if (parsed.error) {
    return NextResponse.json({ error: parsed.error, code: "INVALID_CATEGORY" }, { status: 400 });
  }
  return handleSearch(parsed.params, request);
}

/** Read-only POST variant for tool calls that send JSON instead of a query string. */
export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = parseSearchParams({
    q: body.q,
    category: body.category,
    active_only: body.active_only,
    activeOnly: body.activeOnly,
  });
  if (parsed.error) {
    return NextResponse.json({ error: parsed.error, code: "INVALID_CATEGORY" }, { status: 400 });
  }
  return handleSearch(parsed.params, request);
}
