import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { normalizeOptions } from "@/lib/agent-options";
import { readDataModeFromRequest } from "@/lib/data-mode";
import {
  getLead,
  searchKnowledgeBase,
  SupabaseUnavailableError,
} from "@/lib/server/repository";
import {
  SUPPORTED_LANGUAGES,
  buildRostaContext,
  buildRostaSystemPrompt,
} from "@/lib/server/rosta-prompt";

export const dynamic = "force-dynamic";

type ChatReq = {
  messages: { role: "user" | "assistant"; content: string }[];
  leadId?: string;
  language?: string;
  channel?: "web" | "whatsapp" | "messenger" | "instagram";
};

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

function buildChannelContext(channel: NonNullable<ChatReq["channel"]>): string {
  if (channel === "whatsapp") {
    return "CHANNEL: WhatsApp. You are already speaking with the lead on WhatsApp. Do NOT ask for their phone or WhatsApp number. If they request a PDF or brochure, confirm you can send it right here in this WhatsApp chat (and ask only for their email if needed).";
  }
  if (channel === "messenger" || channel === "instagram") {
    return `CHANNEL: ${channel}. You are already speaking with the lead in chat. If they request a PDF or brochure, offer to share it here or ask for their email or WhatsApp number.`;
  }
  return "CHANNEL: Web chat.";
}

function tryParseExtraction(text: string): Record<string, unknown> | null {
  const cleaned = text.trim();
  if (!cleaned) return null;
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    // Tolerate trailing prose or a missing final brace by parsing the first
    // JSON object in the block.
    const start = cleaned.indexOf("{");
    if (start === -1) return null;
    const slice = cleaned.slice(start);
    const end = slice.lastIndexOf("}");
    if (end === -1) return null;
    try {
      const parsed = JSON.parse(slice.slice(0, end + 1));
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

/**
 * Extracts the <extraction>...</extraction> block (closing tag optional) and
 * returns the cleaned user-facing reply with the block fully removed.
 */
function extractExtraction(
  reply: string
): { raw: string; extracted: Record<string, unknown> | null } {
  const openMatch = reply.match(/<extraction>/i);
  if (!openMatch) return { raw: reply, extracted: null };

  const openIndex = openMatch.index ?? 0;
  const closeMatch = reply.slice(openIndex).match(/<\/extraction>/i);

  let blockStart: number;
  let blockEnd: number;
  let jsonText: string;

  if (closeMatch) {
    const closeIndex = openIndex + (closeMatch.index ?? 0);
    blockStart = openIndex + openMatch[0].length;
    blockEnd = closeIndex + closeMatch[0].length;
    jsonText = reply.slice(blockStart, closeIndex);
  } else {
    // No closing tag: take everything from <extraction> to end of string.
    blockStart = openIndex + openMatch[0].length;
    blockEnd = reply.length;
    jsonText = reply.slice(blockStart);
  }

  return {
    raw: (reply.slice(0, openIndex) + reply.slice(blockEnd)).trim(),
    extracted: tryParseExtraction(jsonText),
  };
}

function normalizeExtracted(raw: Record<string, unknown>, requestedLanguage?: string) {
  const budgetRaw = raw.budget;
  let budget: { amount: number; currency: string } | null = null;
  if (budgetRaw && typeof budgetRaw === "object") {
    const amount = Number((budgetRaw as Record<string, unknown>).amount);
    if (Number.isFinite(amount)) {
      const currency = String((budgetRaw as Record<string, unknown>).currency ?? "").trim();
      budget = { amount, currency: currency || "—" };
    }
  } else if (typeof budgetRaw === "number" && Number.isFinite(budgetRaw)) {
    budget = { amount: budgetRaw, currency: "—" };
  }

  const language = String(raw.language ?? "").trim() || requestedLanguage || "—";
  return {
    language: SUPPORTED_LANGUAGES.includes(language) ? language : language || "—",
    intent: raw.intent ? String(raw.intent) : null,
    budget,
    phone: typeof raw.phone === "string" && raw.phone.trim() ? raw.phone : null,
    email: typeof raw.email === "string" && raw.email.trim() ? raw.email : null,
    options: normalizeOptions(raw.options, raw.intent ? String(raw.intent) : undefined),
  };
}

async function logUsage(
  admin: ReturnType<typeof getSupabaseAdmin>,
  row: Record<string, unknown>
): Promise<void> {
  if (!admin) return;
  try {
    await admin.from("ai_usage_logs").insert(row);
  } catch {
    // Usage logging is non-fatal.
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ChatReq;
    const channel = body.channel ?? "web";
    const messages: ChatReq["messages"] = Array.isArray(body?.messages) ? body.messages.slice(-20) : [];
    if (messages.length === 0) {
      return NextResponse.json({ error: "messages are required" }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!OPENROUTER_API_KEY) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY is not configured" },
        { status: 502 }
      );
    }

    const mode = readDataModeFromRequest(request);

    // Active Knowledge Base rows are the only allowed source for prices.
    // Live mode errors propagate (no mock fallback); Demo mode uses mock rows.
    const kbItems = await searchKnowledgeBase({ activeOnly: true }, mode);

    let lead: Record<string, unknown> | null = null;
    if (body.leadId) {
      const leadRow = await getLead(body.leadId, mode);
      lead = (leadRow as unknown as Record<string, unknown> | null) ?? null;
    }

    const context = buildRostaContext(kbItems, lead);
    const systemPrompt = buildRostaSystemPrompt(4);

    type LlmCandidate = {
      provider: "gemini" | "openrouter";
      model: string;
      url: string;
      apiKey: string;
    };

    const candidates: LlmCandidate[] = [];

    // Google AI Studio (OpenAI-compatible) is the primary provider.
    if (GEMINI_API_KEY) {
      candidates.push({
        provider: "gemini",
        model: GEMINI_MODEL,
        url: GEMINI_URL,
        apiKey: GEMINI_API_KEY,
      });
    }

    // OpenRouter is only the fallback when Gemini is unavailable or fails.
    if (OPENROUTER_API_KEY) {
      const primaryModel = process.env.OPENROUTER_MODEL || "google/gemma-4-26b-a4b-it:free";
      const openrouterModels = [
        primaryModel,
        "nvidia/nemotron-3.5-lightning:free",
        "recursive/flint-v1.1:free",
        "google/gemma-4-31b-it:free",
        "z-ai/glm-5.3:free",
        "prime-intellect/intellect-4:free",
      ].filter((model, index, array) => array.indexOf(model) === index);

      for (const model of openrouterModels) {
        candidates.push({
          provider: "openrouter",
          model,
          url: OPENROUTER_URL,
          apiKey: OPENROUTER_API_KEY,
        });
      }
    }

    if (candidates.length === 0) {
      return NextResponse.json(
        {
          error: "No LLM provider is configured (set GEMINI_API_KEY or OPENROUTER_API_KEY)",
          code: "NO_LLM_PROVIDER",
        },
        { status: 502 }
      );
    }

    let chosen: {
      provider: "gemini" | "openrouter";
      content: string;
      model: string;
      usage?: { total_tokens?: number };
    } | null = null;
    const failures: string[] = [];

    for (const candidate of candidates) {
      let response: Response;
      try {
        response = await fetch(candidate.url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${candidate.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: candidate.model,
            messages: [
              { role: "system", content: `${systemPrompt}\n\n${context}\n\n${buildChannelContext(channel)}` },
              ...messages,
            ],
            temperature: 0.4,
            max_tokens: 450,
          }),
          signal: AbortSignal.timeout(30_000),
        });
      } catch (err) {
        failures.push(
          `${candidate.provider}/${candidate.model}: request failed (${
            err instanceof Error ? err.message : "unknown error"
          })`
        );
        continue;
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        failures.push(`${candidate.provider}/${candidate.model} [${response.status}]: ${errText.slice(0, 300)}`);
        continue;
      }

      const json = (await response.json().catch(() => ({}))) as {
        choices?: { message?: { content?: string } }[];
        model?: string;
        usage?: { total_tokens?: number };
      };
      const content = json.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim()) {
        chosen = {
          provider: candidate.provider,
          content,
          model: json.model ?? candidate.model,
          usage: json.usage,
        };
        break;
      }
      failures.push(`${candidate.provider}/${candidate.model} [200]: empty content`);
    }

    if (!chosen) {
      return NextResponse.json(
        {
          error: "All LLM providers failed or returned empty content",
          details: failures.slice(0, 6),
        },
        { status: 502 }
      );
    }

    // Always strip the extraction block (even if unclosed) so no raw tags leak.
    const { raw: reply, extracted: rawExtracted } = extractExtraction(chosen.content);
    if (!reply) {
      return NextResponse.json(
        { error: "LLM reply contained only an extraction block", code: "EMPTY_REPLY" },
        { status: 502 }
      );
    }
    const extracted = normalizeExtracted(rawExtracted ?? {}, body.language);

    await logUsage(admin, {
      provider: chosen.provider,
      operation: "chat",
      model: chosen.model,
      units: chosen.usage?.total_tokens ?? null,
      cost_amount: 0,
      currency: "USD",
    });

    return NextResponse.json({
      reply,
      provider: chosen.provider,
      modelUsed: chosen.model,
      currency: "USD",
      costAmount: 0,
      options: extracted.options,
      extracted,
    });
  } catch (err) {
    if (err instanceof SupabaseUnavailableError) {
      return NextResponse.json(
        { error: err.message, code: "SUPABASE_UNAVAILABLE" },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Agent chat failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
