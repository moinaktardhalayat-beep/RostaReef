import { getSupabaseAdmin } from "@/lib/supabase/server";
import { buildFallbackOptions } from "@/lib/agent-options";
import { searchKnowledgeBase } from "@/lib/server/repository";
import {
  SUPPORTED_LANGUAGES,
  buildRostaContext,
  buildRostaSystemPrompt,
} from "@/lib/server/rosta-prompt";
import type { DataMode } from "@/lib/data-mode";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

type ChatMessage = { role: "user" | "assistant"; content: string };

export type AgentReplyResult = {
  reply: string;
  provider: "gemini" | "openrouter";
  modelUsed: string;
  options: string[];
  extracted: {
    language: string;
    intent: string | null;
    budget: { amount: number; currency: string } | null;
    phone: string | null;
    email: string | null;
    options: string[];
  };
};

function tryParseExtraction(text: string): Record<string, unknown> | null {
  const cleaned = text.trim();
  if (!cleaned) return null;
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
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
  };
}

function normalizeOptionsLimited(
  raw: unknown,
  intent: string | null,
  maxOptions: number
): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, maxOptions);
    if (cleaned.length >= 2) return cleaned;
  }
  return buildFallbackOptions(intent).slice(0, maxOptions);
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


export async function generateAgentReply(input: {
  messages: ChatMessage[];
  lead?: Record<string, unknown> | null;
  maxOptions?: number;
  primaryModel?: string;
  language?: string;
  mode?: DataMode;
}): Promise<AgentReplyResult> {
  const mode = input.mode ?? "live";
  const admin = getSupabaseAdmin();
  if (mode === "live" && !admin) throw new Error("Supabase is not configured in live mode");

  const maxOptions = input.maxOptions ?? 4;
  const primaryModel = input.primaryModel ?? "gemini-3.5-flash-lite";

  const kbItems = await searchKnowledgeBase({ activeOnly: true }, mode);

  const context = buildRostaContext(kbItems, input.lead ?? null);

  const systemPrompt = buildRostaSystemPrompt(maxOptions);

  type LlmCandidate = {
    provider: "gemini" | "openrouter";
    model: string;
    url: string;
    apiKey: string;
  };

  const candidates: LlmCandidate[] = [];
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    candidates.push({
      provider: "gemini",
      model: primaryModel,
      url: GEMINI_URL,
      apiKey: geminiKey,
    });
  }

  const openrouterKey = process.env.OPENROUTER_API_KEY;
  if (openrouterKey) {
    const primary = process.env.OPENROUTER_MODEL || "google/gemma-4-26b-a4b-it:free";
    const models = [
      primary,
      "nvidia/nemotron-3.5-lightning:free",
      "recursive/flint-v1.1:free",
      "google/gemma-4-31b-it:free",
      "z-ai/glm-5.3:free",
      "prime-intellect/intellect-4:free",
    ].filter((model, index, array) => array.indexOf(model) === index);

    for (const model of models) {
      candidates.push({
        provider: "openrouter",
        model,
        url: OPENROUTER_URL,
        apiKey: openrouterKey,
      });
    }
  }

  if (candidates.length === 0) {
    throw new Error("No LLM provider is configured (set GEMINI_API_KEY or OPENROUTER_API_KEY)");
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
            { role: "system", content: `${systemPrompt}\n\n${context}` },
            ...input.messages,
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
    throw new Error(`All LLM providers failed or returned empty content: ${failures.slice(0, 3).join(" | ")}`);
  }

  const { raw: reply, extracted: rawExtracted } = extractExtraction(chosen.content);
  if (!reply) throw new Error("LLM reply contained only an extraction block");

  const extracted = normalizeExtracted(rawExtracted ?? {}, input.language);
  const options = normalizeOptionsLimited(
    (rawExtracted as Record<string, unknown> | null)?.options,
    extracted.intent,
    maxOptions
  );

  await logUsage(admin, {
    provider: chosen.provider,
    operation: "chat",
    model: chosen.model,
    units: chosen.usage?.total_tokens ?? null,
    cost_amount: 0,
    currency: "USD",
  });

  return {
    reply,
    provider: chosen.provider,
    modelUsed: chosen.model,
    options,
    extracted: { ...extracted, options },
  };
}
