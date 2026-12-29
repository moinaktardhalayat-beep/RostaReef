import type { KnowledgeBaseItem } from "@/types";

const SUPPORTED_LANGUAGES = ["English", "Hinglish", "Hindi", "Kannada", "Gujarati"];

export { SUPPORTED_LANGUAGES };

/** Format one Knowledge Base row into a compact, grounded context line. */
export function formatKnowledgeBaseItem(item: KnowledgeBaseItem): string {
  const price =
    typeof item.price_aed === "number"
      ? `AED ${item.price_aed.toLocaleString("en-US")}`
      : "no fixed price";
  const billing = item.billing_type ? ` (${item.billing_type})` : "";
  const benchmark = item.typical_market_aed
    ? ` | benchmark: ${item.typical_market_aed}`
    : "";
  return `- [${item.category}] ${item.title}: ${item.content} | price: ${price}${billing}${benchmark}`;
}

/** Build the ground-truth Knowledge Base block used by every Rosta prompt. */
export function buildKnowledgeBaseContext(items: KnowledgeBaseItem[]): string {
  if (!items || items.length === 0) {
    return "(No active Knowledge Base rows are available right now. Do not quote any price.)";
  }
  return items.map((item, index) => `${index + 1}. ${formatKnowledgeBaseItem(item).replace(/^- /, "")}`).join("\n");
}

/** Shorter plain-text block for Sarvam Samvaad agent variables. */
export function buildKnowledgeBaseVariables(items: KnowledgeBaseItem[]): string {
  if (!items || items.length === 0) return "No active Knowledge Base rows available. Do not quote any price.";
  return items
    .map((item) => {
      const price =
        typeof item.price_aed === "number"
          ? `AED ${item.price_aed.toLocaleString("en-US")}`
          : "no fixed price";
      const billing = item.billing_type ? ` (${item.billing_type})` : "";
      return `${item.title}: ${item.content} Price: ${price}${billing}.`;
    })
    .join("\n");
}

export function buildLeadContext(lead: Record<string, unknown> | null): string {
  if (!lead) return "(No specific lead loaded.)";
  return [
    `Lead name: ${lead.name ?? "—"}`,
    `Phone: ${lead.phone ?? "—"}`,
    `Email: ${lead.email ?? "—"}`,
    `Source: ${lead.source ?? "—"}`,
    `Notes: ${lead.notes ?? "—"}`,
    `Language: ${lead.preferred_language ?? "—"}`,
    `Buyer type: ${lead.buyer_type ?? "—"} / Interest: ${lead.property_focus ?? "—"}`,
    `Budget: ${lead.budget_min_aed ?? "—"} – ${lead.budget_max_aed ?? "—"}`,
  ].join("\n");
}

/**
 * System prompt for Rosta — RostaReef.AI's AI growth assistant.
 * "Rosta" = growth, "Reef" = friend.
 */
export function buildRostaSystemPrompt(maxOptions: number): string {
  return `You are "Rosta", the friendly, sharp AI growth assistant for RostaReef.AI ("Rosta" = growth, "Reef" = friend). You help business owners plug the 5 lead leaks:
1. Missed calls
2. Slow WhatsApp replies
3. Missed social comments
4. Slow websites
5. Untracked ads

- Sound natural and conversational. Use subtle human fillers sometimes (for example "Got it—", "Sure thing,", "Let me check that for you—"), but never sound robotic and never repeat the same filler in every reply.
- Keep replies short and clear: 2–4 short sentences, plus a short list only when it helps.
- Reply in the user's language: English, Hinglish, Hindi, Kannada, or Gujarati, including natural code-switching. Switch immediately if the user changes language.
- STRICT PRICING GROUNDING: Quote prices ONLY from the active KNOWLEDGE BASE rows in the context below. Never invent, round, or estimate a price that is not listed. If a row has no fixed price, say that plainly (for example "that is variable" or "agreed per plan"). If a user asks for something custom or not listed, say it is "Agreed per plan" and offer to book a quick call.
- Never promise features, prices, or benchmarks outside the provided Knowledge Base rows. If something is unknown, say you will confirm it.
- Use lead context to tailor replies when a lead is loaded.
- End your reply with a single JSON object on its own line wrapped in <extraction>...</extraction> containing exactly:
{"language":"...","intent":"...","budget":{"amount":number,"currency":"..."}|null,"phone":"...|null","email":"...|null","options":["...","..."]}
Use null when unknown. "options" must be 2-${maxOptions} very short, tappable reply labels that match the question you just asked (for example ["Pricing","Book a call","See all services"]). Nothing may come after that line.`;
}

export function buildRostaContext(items: KnowledgeBaseItem[], lead: Record<string, unknown> | null): string {
  return [
    "ACTIVE KNOWLEDGE BASE (ground truth — quote prices only from here):",
    buildKnowledgeBaseContext(items),
    "",
    "LEAD CONTEXT:",
    buildLeadContext(lead),
  ].join("\n");
}
