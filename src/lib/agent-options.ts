export const FALLBACK_OPTIONS = ["Yes", "Not now", "Tell me more"];

/** Pick short tappable pills that match the qualification question just asked. */
export function buildFallbackOptions(intent?: string | null): string[] {
  const text = (intent ?? "").toLowerCase();
  if (/(invest|roi|yield|rental|returns)/.test(text)) {
    return ["Investment", "Self-Use", "Just Exploring"];
  }
  if (/(service|buy|get started|automation)/.test(text)) {
    return ["Inbound", "Outbound follow-up", "Both"];
  }
  if (/(budget|price|cost|afford|how much)/.test(text)) {
    return ["Under 1M", "1M–2M", "2M–5M", "5M+"];
  }
  return [...FALLBACK_OPTIONS];
}

export function normalizeOptions(raw: unknown, intent?: string | null): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 4);
    if (cleaned.length >= 2) return cleaned;
  }
  return buildFallbackOptions(intent);
}
