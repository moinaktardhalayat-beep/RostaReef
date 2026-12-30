"use client";

import { useEffect, useRef, useState } from "react";
import {
  AgentState,
  BrowserAudioInterface,
  ConversationAgent,
  InteractionType,
} from "@sarvam/voice-agents-sdk/browser";
import type { ServerTranscriptMsg } from "@sarvam/voice-agents-sdk/browser";
import type { ServerEventBase } from "@sarvam/voice-agents-sdk/browser";
import { useApiData } from "@/lib/useApiData";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import type { AgentMessage, KnowledgeBaseItem, Lead } from "@/types";
import { normalizeOptions } from "@/lib/agent-options";
import {
  Zap,
  MessageSquare,
  Calendar,
  X,
  Languages,
  Send,
  Loader2,
  Mic,
  User,
  Phone,
  PhoneOff,
} from "lucide-react";

type IntegrationStatus = {
  SUPABASE_SERVICE_ROLE_KEY: boolean;
  GEMINI_API_KEY: boolean;
  SARVAM_API_KEY: boolean;
  META_ACCESS_TOKEN: boolean;
  WHATSAPP_CLOUD_TOKEN: boolean;
  WHATSAPP_PHONE_NUMBER_ID: boolean;
  WHATSAPP: boolean;
  GOOGLE_ADS: boolean;
};

// Agent 2: WhatsApp & Voice Screening Agent
export function WhatsAppVoiceScreeningAgent({
  onOpenTranscripts,
}: {
  onOpenTranscripts: () => void;
}) {
  const languages = [
    { name: "Hindi", key: "hindi", color: "bg-amber-500/20 text-amber-300" },
    { name: "Kannada", key: "kannada", color: "bg-purple-500/20 text-purple-300" },
    { name: "Gujarati", key: "gujarati", color: "bg-teal-soft/20 text-emerald-300" },
    { name: "English", key: "english", color: "bg-blue-500/20 text-blue-300" },
    { name: "Hinglish", key: "hinglish", color: "bg-zinc-500/20 text-zinc-300" },
  ];

  const recentCalls = [
    { lead: "Vikram Malhotra", language: "Hindi", duration: "4m 20s", status: "Connected" },
    { lead: "Suresh Kulkarni", language: "Kannada", duration: "3m 12s", status: "Voicemail" },
    { lead: "Pooja Shah", language: "Gujarati", duration: "5m 45s", status: "Connected" },
  ];

  return (
    <div className="glass-card p-6 rounded-xl border border-champagne/20">
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare size={18} className="text-emerald-400" />
        <p className="text-[11px] font-medium text-warm-slate uppercase tracking-wider">Agent 2: WhatsApp & Voice Screening Agent</p>
      </div>
      <div className="space-y-3 mb-4">
        <p className="text-sm text-warm-slate/80">Language Badges</p>
        <div className="flex flex-wrap gap-2">
          {languages.map((l) => (
            <span key={l.key} className={`px-2 py-1 rounded text-[9px] font-medium ${l.color}`}>{l.name}</span>
          ))}
        </div>
      </div>
      <div className="space-y-3 mb-4">
        <p className="text-sm text-warm-slate/80">WhatsApp Call Permission</p>
        <p className="text-lg font-bold text-ink">temporary</p>
        <p className="text-xs text-warm-slate">Status: Call permission requested — awaiting lead confirmation</p>
      </div>
      <div className="space-y-3 mb-4">
        <p className="text-sm text-warm-slate/80">Recent Call Log (Sarvam AI)</p>
        <div className="space-y-2">
          {recentCalls.map((call) => (
            <div key={call.lead} className="flex items-center justify-between p-2 rounded-lg bg-champagne-soft/60 border border-champagne/20">
              <div className="flex items-center gap-3">
                <span className="text-sm text-ink">{call.lead}</span>
                <span className="text-[10px] text-warm-slate">{call.language}</span>
                <span className="text-[10px] text-warm-slate">{call.duration}</span>
              </div>
              <span className={`text-[10px] font-medium ${
                call.status === "Connected" ? "text-emerald-400" : "text-zinc-400"
              }`}>{call.status}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-warm-slate/80">Transcript Drawer (Sarvam Voice)</p>
        <button
          onClick={onOpenTranscripts}
          className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-champagne-soft/60 border border-champagne/20 hover:border-champagne transition-colors text-sm font-medium text-ink"
        >
          <Calendar size={16} /> Open Transcript Drawer
        </button>
      </div>
    </div>
  );
}

// ========== Meta Ads Planner Agent ==========
type PlannerTabId = "setup" | "audience" | "copy" | "checklist";

type KnowledgeBaseOption = Pick<
  KnowledgeBaseItem,
  "id" | "title" | "category" | "content" | "price_aed" | "billing_type"
>;

const AUDIENCE_PRESETS = [
  { id: "uae-residents", label: "UAE Residents", geo: "Dubai, Abu Dhabi, Sharjah", intent: "End-Users" },
  { id: "india-nri", label: "India / NRI", geo: "India, Gulf diaspora", intent: "Premium plan Investors" },
  { id: "uk-europe", label: "UK / Europe", geo: "London, Dubai diaspora", intent: "Premium plan Investors" },
  { id: "gcc", label: "GCC", geo: "Saudi, Qatar, Kuwait, Bahrain", intent: "High-Yield Rental Investors" },
] as const;

const BUYER_INTENTS = [
  "Premium plan Investors",
  "First-Time Buyers",
  "High-Yield Rental Investors",
  "End-Users",
];

const GOALS = [
  { id: "lead-form", label: "Lead Form" },
  { id: "whatsapp-click", label: "WhatsApp Click" },
  { id: "retargeting", label: "Retargeting" },
] as const;


function formatMoney(value: number | null | undefined, currency?: string | null) {
  if (typeof value !== "number" || value <= 0) return "Price on request";
  return `${value.toLocaleString("en-US")} ${currency ?? ""}`.trim();
}

function MetaAdsPlannerAgent() {
  const [tab, setTab] = useState<PlannerTabId>("setup");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kbItems, setKbItems] = useState<KnowledgeBaseOption[]>([]);
  const [kbLoading, setKbLoading] = useState(true);
  const [kbError, setKbError] = useState<string | null>(null);

  const [kbId, setKbId] = useState("");
  const [goal, setGoal] = useState<(typeof GOALS)[number]["id"]>("lead-form");
  const [dailyBudget, setDailyBudget] = useState(50);
  const [currency, setCurrency] = useState("AED");
  const [durationDays, setDurationDays] = useState(30);

  const [preset, setPreset] = useState<string>("uae-residents");
  const [customGeo, setCustomGeo] = useState("");
  const [buyerIntents, setBuyerIntents] = useState<string[]>(["End-Users"]);
  const [area, setArea] = useState("");
  const [ageMin, setAgeMin] = useState(28);
  const [ageMax, setAgeMax] = useState(55);
  const [language, setLanguage] = useState<string>("English");
  const [interests, setInterests] = useState<string[]>([
    "lead automation",
    "AI automation",
    "Premium plan",
  ]);
  const [interestInput, setInterestInput] = useState("");

  const [tone, setTone] = useState<(typeof LANGUAGES)[number]>("English");
  const [generated, setGenerated] = useState<{
    primaryText: string;
    headline: string;
    cta: string;
    hooks: string[];
    model: string;
  } | null>(null);
  const [copyFlash, setCopyFlash] = useState<string | null>(null);

  // Load active Knowledge Base rows for the campaign setup selector.
  useEffect(() => {
    let cancelled = false;
    setKbLoading(true);
    setKbError(null);
    fetch(`/api/agent/knowledge-base?active_only=true&t=${Date.now()}`, { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as {
          items?: KnowledgeBaseOption[];
          error?: string;
        };
        if (!res.ok) throw new Error(json?.error ?? `Knowledge Base request failed (${res.status})`);
        if (cancelled) return;
        setKbItems(json?.items ?? []);
      })
      .catch((err: unknown) => {
        if (!cancelled) setKbError(err instanceof Error ? err.message : "Failed to load Knowledge Base");
      })
      .finally(() => {
        if (!cancelled) setKbLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedItem = kbItems.find((item) => item.id === kbId) ?? null;

  const toggleIntention = (value: string) => {
    setBuyerIntents((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  const addInterest = () => {
    const value = interestInput.trim();
    if (!value) return;
    setInterests((prev) => (prev.some((i) => i.toLowerCase() === value.toLowerCase()) ? prev : [...prev, value]));
    setInterestInput("");
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFlash(label);
      window.setTimeout(() => setCopyFlash(null), 1500);
    } catch {
      setError("Clipboard access is blocked in this browser.");
    }
  };

  const generateCopy = async () => {
    setError(null);
    setLoading(true);
    setGenerated(null);
    try {
      if (!selectedItem) throw new Error("Select a live Knowledge Base item first.");
      if (!process.env.NEXT_PUBLIC_APP_URL) {
        // The route is same-origin; no public URL needed for the call itself.
      }
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "agent",
          language,
          messages: [
            {
              role: "user",
              content: [
                "Create a Meta ads campaign brief for RostaReef.AI.",
                `Knowledge Base item: ${selectedItem.title} (${selectedItem.category})`,
                `Details: ${selectedItem.content}`,
                `Price: ${formatMoney(selectedItem.price_aed, "AED")}${selectedItem.billing_type ? ` (${selectedItem.billing_type})` : ""}`,
                `Goal: ${goal}`,
                `Daily budget: ${dailyBudget} ${currency} for ${durationDays} days`,
                `Audience preset: ${preset}`,
                `Custom geo: ${customGeo || "—"}`,
                `Buyer intents: ${buyerIntents.join(", ") || "—"}`,
                `Preferred area: ${area || "—"}`,
                `Age: ${ageMin}–${ageMax}`,
                `Language: ${language}`,
                `Interest tags: ${interests.join(", ")}`,
                `Language of copy: ${tone}`,
                "Return JSON: { primaryText, headline, cta, hooks: [3 strings], model }",
              ].join("\n"),
            },
          ],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        extracted?: unknown;
      };
      if (!res.ok) throw new Error(json?.error ?? `Copy generation failed (${res.status})`);

      const text = json?.reply ?? "";
      let parsed: {
        primaryText?: string;
        headline?: string;
        cta?: string;
        hooks?: string[];
        model?: string;
      } = {};
      try {
        const cleaned = text.replace(/^```(?:json)?|```$/g, "").trim();
        parsed = JSON.parse(cleaned);
      } catch {
        // Fall back to a plain-text brief rather than failing silently.
        parsed = { primaryText: text, headline: "—", cta: "—", hooks: ["—"] };
      }
      setGenerated({
        primaryText: parsed.primaryText ?? "",
        headline: parsed.headline ?? "—",
        cta: parsed.cta ?? "—",
        hooks: Array.isArray(parsed.hooks) ? parsed.hooks : [],
        model: typeof parsed.model === "string" ? parsed.model : "gemini",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Copy generation failed");
    } finally {
      setLoading(false);
    }
  };

  const tabs: { id: PlannerTabId; label: string }[] = [
    { id: "setup", label: "Campaign Setup" },
    { id: "audience", label: "Audience Targeting" },
    { id: "copy", label: "Ad Copy & Hooks" },
    { id: "checklist", label: "Launch Checklist & Budget" },
  ];

  const budgetTotal = dailyBudget * durationDays;

  return (
    <div className="rounded-xl border border-champagne/20 bg-white/95 p-4 shadow-[0_1px_2px_rgba(27,36,44,0.04),0_10px_30px_-18px_rgba(27,36,44,0.18)] sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Zap size={18} className="text-champagne" />
        <p className="text-[11px] font-medium uppercase tracking-wider text-warm-slate">
          Agent 1: Meta Ads Planner
        </p>
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-champagne/20 bg-champagne-soft/60 p-1" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === t.id
                ? "bg-teal text-white hover:bg-teal-hover"
                : "text-warm-slate hover:text-ink hover:bg-white/60"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-[12px] text-rose-700">
          <p className="font-medium">Something went wrong</p>
          <p className="mt-0.5">{error}</p>
        </div>
      )}

      {tab === "setup" && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Live Knowledge Base (Supabase knowledge_base)
              </span>
              <select
                value={kbId}
                onChange={(e) => setKbId(e.target.value)}
                disabled={kbLoading}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne disabled:opacity-60"
              >
                <option value="">{kbLoading ? "Loading Knowledge Base…" : "Select a Knowledge Base item"}</option>
                {kbItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {item.category}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Goal
              </span>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as (typeof GOALS)[number]["id"])}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              >
                {GOALS.map((g) => (
                  <option key={g.id} value={g.id}>{g.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Daily budget
              </span>
              <input
                type="number"
                min={1}
                value={dailyBudget}
                onChange={(e) => setDailyBudget(Number(e.target.value))}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm tabular-nums text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Currency
              </span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              >
                {["AED", "USD", "GBP", "EUR"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Duration (days)
              </span>
              <input
                type="number"
                min={1}
                max={180}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm tabular-nums text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              />
            </label>
          </div>

          {kbError && (
            <DataErrorBanner
              message={`Could not load live Knowledge Base: ${kbError}`}
              hint="Live mode needs Supabase table knowledge_base. Run supabase/knowledge_base.sql if it is missing."
            />
          )}

          <button
            type="button"
            onClick={() => setTab("audience")}
            className="w-full rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover"
          >
            Continue to Audience
          </button>
        </div>
      )}

      {tab === "audience" && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Location / Geo preset
              </span>
              <select
                value={preset}
                onChange={(e) => setPreset(e.target.value)}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              >
                {AUDIENCE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Custom geo (optional)
              </span>
              <input
                value={customGeo}
                onChange={(e) => setCustomGeo(e.target.value)}
                placeholder="e.g. Abu Dhabi, Dubai Hills"
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Preferred area
              </span>
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Pune, JVC"
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                  Age min
                </span>
                <input
                  type="number"
                  value={ageMin}
                  onChange={(e) => setAgeMin(Number(e.target.value))}
                  className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm tabular-nums text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                  Age max
                </span>
                <input
                  type="number"
                  value={ageMax}
                  onChange={(e) => setAgeMax(Number(e.target.value))}
                  className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm tabular-nums text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Language
              </span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              >
                {["English", "Hindi", "Hinglish", "Arabic", "Urdu", "Russian", "French"].map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                Copy language
              </span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as (typeof LANGUAGES)[number])}
                className="w-full rounded-xl border border-champagne/20 bg-champagne-soft/60 p-2.5 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-warm-slate">
              Buyer intent (multi-select)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BUYER_INTENTS.map((intent) => {
                const active = buyerIntents.includes(intent);
                return (
                  <button
                    key={intent}
                    type="button"
                    onClick={() => toggleIntention(intent)}
                    aria-pressed={active}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-teal bg-teal-soft text-teal"
                        : "border-champagne/20 bg-champagne-soft/40 text-warm-slate hover:text-ink"
                    }`}
                  >
                    {intent}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-warm-slate">
              Meta interest tags
            </p>
            <div className="flex flex-wrap gap-1.5">
              {interests.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full border border-champagne/30 bg-champagne-soft/70 px-2.5 py-1 text-[11px] text-ink"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => setInterests((prev) => prev.filter((t) => t !== tag))}
                    className="text-warm-slate/70 hover:text-rose-600"
                    aria-label={`Remove ${tag}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1.5">
              <input
                value={interestInput}
                onChange={(e) => setInterestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addInterest();
                  }
                }}
                placeholder="Add interest tag"
                className="min-w-0 flex-1 rounded-xl border border-champagne/20 bg-champagne-soft/60 px-3 py-1.5 text-[12px] text-ink outline-none focus:border-champagne"
              />
              <button
                type="button"
                onClick={addInterest}
                className="rounded-xl border border-champagne/30 px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-champagne-soft"
              >
                Add
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("copy")}
              className="rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover"
            >
              Continue to Ad Copy
            </button>
            <button
              type="button"
              onClick={() => setTab("setup")}
              className="rounded-xl border border-champagne/30 px-4 py-2.5 text-sm font-medium text-ink hover:bg-champagne-soft"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {tab === "copy" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={generateCopy}
              disabled={loading}
              className="rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:opacity-60"
            >
              {loading ? "Generating…" : "Generate Copy with Gemini"}
            </button>
            {copyFlash && <span className="text-[11px] text-emerald-600">Copied: {copyFlash}</span>}
          </div>

          {loading && (
            <div className="flex items-center gap-2 text-[12px] text-warm-slate">
              <Loader2 size={14} className="animate-spin" /> Generating primary text, headline, CTA, and 3 hooks…
            </div>
          )}

          {generated && (
            <div className="space-y-3">
              <div className="rounded-xl border border-champagne/20 bg-champagne-soft/40 p-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-warm-slate">Primary text</p>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(generated.primaryText, "primary text")}
                    className="text-[11px] font-medium text-teal hover:underline"
                  >
                    Copy
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">{generated.primaryText}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-champagne/20 p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-warm-slate">Headline</p>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(generated.headline, "headline")}
                      className="text-[11px] font-medium text-teal hover:underline"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="text-[13px] font-semibold text-ink">{generated.headline}</p>
                </div>
                <div className="rounded-xl border border-champagne/20 p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-warm-slate">CTA</p>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(generated.cta, "CTA")}
                      className="text-[11px] font-medium text-teal hover:underline"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="text-[13px] text-ink">{generated.cta}</p>
                </div>
              </div>

              <div>
                <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-warm-slate">
                  Scroll-stopping hooks
                </p>
                <ol className="space-y-1.5">
                  {generated.hooks.map((hook, index) => (
                    <li key={index} className="flex items-start gap-2 text-[13px] text-ink">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-champagne-soft text-[10px] font-bold text-[#6E5A38]">
                        {index + 1}
                      </span>
                      <span className="flex-1">{hook}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(hook, `hook ${index + 1}`)}
                        className="shrink-0 text-[11px] font-medium text-teal hover:underline"
                      >
                        Copy
                      </button>
                    </li>
                  ))}
                </ol>
              </div>

              <p className="text-[10px] text-warm-slate/70">Model: {generated.model}</p>
            </div>
          )}
        </div>
      )}

      {tab === "checklist" && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-champagne/20 p-3">
              <p className="text-[11px] uppercase tracking-wider text-warm-slate">Daily budget</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{dailyBudget} {currency}</p>
            </div>
            <div className="rounded-xl border border-champagne/20 p-3">
              <p className="text-[11px] uppercase tracking-wider text-warm-slate">Duration</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{durationDays} days</p>
            </div>
            <div className="rounded-xl border border-champagne/20 p-3">
              <p className="text-[11px] uppercase tracking-wider text-warm-slate">Estimated total</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {budgetTotal.toLocaleString("en-US")} {currency}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">
            <p className="font-medium">Estimates only — no guaranteed reach or leads</p>
            <p className="mt-1">
              Reach and lead-flow figures depend on Meta auction, audience size, creatives, and
              seasonality. The numbers below are planning assumptions, not promises: roughly{" "}
              {Math.max(1, Math.round(budgetTotal / 12))}–{Math.max(2, Math.round(budgetTotal / 6))}{" "}
              impressions per AED of spend and, for lead-form/WhatsApp goals, an illustrative{" "}
              {Math.max(1, Math.round(budgetTotal / 40))}–{Math.max(2, Math.round(budgetTotal / 18))}{" "}
              leads at an assumed cost per lead of 6–12 {currency}. Validate with your own account data.
            </p>
          </div>

          <div className="rounded-xl border border-champagne/20 p-3">
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-warm-slate">
              Meta Ads Manager brief
            </p>
            <pre className="overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed text-ink">
              {`Campaign: ${selectedItem?.title ?? "—"} (${goal})
Objective: ${goal}
Budget: ${dailyBudget} ${currency}/day for ${durationDays} days (total ~${budgetTotal.toLocaleString("en-US")} ${currency})
Geo: ${AUDIENCE_PRESETS.find((p) => p.id === preset)?.geo ?? preset}${customGeo ? ` + ${customGeo}` : ""}
Intents: ${buyerIntents.join(", ") || "—"}
Age: ${ageMin}–${ageMax}
Language: ${language}
Area: ${area || "—"}
Interests: ${interests.join(", ") || "—"}
Copy language: ${tone}
Primary text: ${generated?.primaryText ?? "—"}
Headline: ${generated?.headline ?? "—"}
CTA: ${generated?.cta ?? "—"}
Hooks: ${(generated?.hooks ?? []).join(" | ") || "—"}`}
            </pre>
            <button
              type="button"
              onClick={() =>
                copyToClipboard(
                  `Campaign: ${selectedItem?.title ?? "—"}
Objective: ${goal}
Budget: ${dailyBudget} ${currency}/day for ${durationDays} days
Geo: ${AUDIENCE_PRESETS.find((p) => p.id === preset)?.geo ?? preset}${customGeo ? ` + ${customGeo}` : ""}
Intents: ${buyerIntents.join(", ") || "—"}
Age: ${ageMin}–${ageMax}
Language: ${language}
Interests: ${interests.join(", ") || "—"}
Primary: ${generated?.primaryText ?? "—"}
Headline: ${generated?.headline ?? "—"}
CTA: ${generated?.cta ?? "—"}`,
                  "brief"
                )
              }
              className="mt-2 rounded-xl border border-champagne/30 px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-champagne-soft"
            >
              Copy brief
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("copy")}
              className="rounded-xl border border-champagne/30 px-4 py-2.5 text-sm font-medium text-ink hover:bg-champagne-soft"
            >
              Back to Copy
            </button>
            <button
              type="button"
              onClick={() => window.alert("Review the brief and launch in Meta Ads Manager. This planner does not create campaigns directly.")}
              className="rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover"
            >
              Open in Ads Manager
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ========== Transcript Drawer (modal) ==========
export type TranscriptItem = {
  id: string;
  language: string;
  lead: string;
  channel: string;
  duration: string;
  text: string;
};

export function TranscriptDrawer({
  open,
  onClose,
  transcripts,
  loading,
  error,
}: {
  open: boolean;
  onClose: () => void;
  transcripts: TranscriptItem[];
  loading?: boolean;
  error?: string | null;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative z-10 h-full w-full max-w-lg bg-[rgb(var(--card))] border-l border-champagne/20 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between h-14 px-6 border-b border-champagne/20">
          <div className="flex items-center gap-2">
            <Languages size={18} className="text-amber-400" />
            <h3 className="text-lg font-bold text-ink">Call Transcripts</h3>
          </div>
          <button onClick={onClose} className="text-warm-slate/80 hover:text-ink">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loading && <p className="text-sm text-warm-slate/80">Loading transcripts…</p>}
          {!loading && error && <p className="text-sm text-rose-400">{error}</p>}
          {!loading && error && <DataErrorBanner message={error} hint="Switch to Demo (Mock) to preview sample transcripts." />}
          {!loading && !error && transcripts.length === 0 && (
            <p className="text-sm text-warm-slate/80">
              No transcripts in this data mode. Switch to Demo (Mock) to preview samples.
            </p>
          )}
          {!loading &&
            !error &&
            transcripts.map((t) => (
              <div key={t.id} className="p-4 rounded-xl bg-champagne-soft/60 border border-champagne/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-ink">{t.lead}</span>
                  <span className="text-[10px] text-warm-slate">{t.channel} • {t.duration}</span>
                </div>
                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium mb-2 ${
                  t.language === "Hindi"
                    ? "bg-amber-500/20 text-amber-300"
                    : t.language === "Kannada"
                    ? "bg-purple-500/20 text-purple-300"
                    : "bg-teal-soft/20 text-emerald-300"
                }`}>{t.language}</span>
                <p className="text-ink text-sm leading-relaxed">{t.text}</p>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

// ========== Agent 2 Live Message Lab ==========
type ChatMsg = { role: "user" | "assistant"; content: string };
type AssistantMeta = {
  provider: string;
  modelUsed: string;
  options: string[];
  costAmount?: number;
  currency?: string;
};
type Extracted = {
  language?: string | null;
  intent?: string | null;
  budget?: { amount?: number; currency?: string } | null;
  phone?: string | null;
  email?: string | null;
  options?: string[];
};
type TtsResponse = {
  audio?: string;
  audioBase64?: string;
  mimeType?: string;
  label?: string;
  costAmount?: number;
  error?: string;
  details?: string[];
};
type ChatResponse = {
  reply?: string;
  provider?: string;
  modelUsed?: string;
  costAmount?: number;
  currency?: string;
  options?: unknown;
  extracted?: Partial<Extracted> | null;
  error?: string;
  details?: string[];
};

const LANGUAGES = ["English", "Hinglish", "Hindi", "Kannada", "Gujarati"];

const QUICK_PROMPTS: { lang: string; msg: string }[] = [
  { lang: "English", msg: "Hi, how can RostaReef.AI stop my missed calls and slow WhatsApp replies?" },
  { lang: "Hinglish", msg: "Namaste! Missed calls aur slow WhatsApp replies kaise fix karte ho? Price kya hai?" },
  { lang: "Hindi", msg: "नमस्ते, मेरी मिस्ड कॉल्स और स्लो WhatsApp रिप्लाई कैसे ठीक होंगी? कीमत क्या है?" },
  { lang: "Kannada", msg: "Namaskara, missed calls mattu slow WhatsApp replies hesari fix madthira? Price eshtu?" },
  { lang: "Gujarati", msg: "Kem chho! Missed calls ane slow WhatsApp replies kevi rite fix thay? Price ketlu chhe?" },
];

const formatInr = (value: number) => `₹${value.toFixed(2)}`;

function QualPill({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Languages;
  label: string;
  value: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-champagne/20 bg-champagne-soft/60 px-2 py-1 text-[11px] font-medium text-ink">
      <Icon size={12} className="text-champagne" />
      {label}: {value}
    </span>
  );
}

export function LiveMessageLab() {
  const [leadId, setLeadId] = useState<string>("");
  const [language, setLanguage] = useState<string>("English");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [meta, setMeta] = useState<Record<number, AssistantMeta>>({});
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [extracted, setExtracted] = useState<Extracted | null>(null);
  const [tts, setTts] = useState<
    Record<number, { loading: boolean; playing: boolean; error?: string; label?: string }>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [sttLoading, setSttLoading] = useState(false);
  const [sttError, setSttError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const threadRef = useRef<HTMLDivElement | null>(null);
  const lastAssistantRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatMsg[]>([]);
  const queueRef = useRef<string[]>([]);
  const processingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const assistantCount = messages.filter((m) => m.role === "assistant").length;
  const latestAssistantIndex = messages.reduce<number>(
    (acc, message, index) => (message.role === "assistant" ? index : acc),
    -1
  );
  const activeProvider = latestAssistantIndex >= 0 ? meta[latestAssistantIndex]?.provider ?? "gemini" : "gemini";

  const { data: leadsData, loading: leadsLoading, error: leadsError } =
    useApiData<{ leads: Lead[]; mode: "live" | "mock" }>("/api/leads");
  const leads = leadsData?.leads ?? [];
  const {
    data: kbData,
    loading: kbLoading,
    error: kbError,
  } = useApiData<{ items: KnowledgeBaseItem[]; mode: "live" | "mock" }>(
    "/api/agent/knowledge-base?active_only=true"
  );
  const knowledgeBase = kbData?.items ?? [];

  // Keep the thread pinned to the newest message (including when a reply arrives).
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  // Ensure the latest assistant bubble (and its controls) is visible.
  useEffect(() => {
    if (latestAssistantIndex === -1) return;
    lastAssistantRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [meta, latestAssistantIndex]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          /* ignore */
        }
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const commitMessages = (next: ChatMsg[]) => {
    messagesRef.current = next;
    setMessages(next);
  };

  // Sequential queue: a new message while the model is still thinking is queued
  // cleanly instead of being dropped or blocking the input.
  const processQueue = async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    try {
      while (queueRef.current.length > 0) {
        const content = queueRef.current.shift()!;
        const controller = new AbortController();
        abortRef.current = controller;
        setSending(true);
        setError(null);

        const requestMessages: ChatMsg[] = [...messagesRef.current, { role: "user", content }];
        commitMessages(requestMessages);
        const assistantIndex = requestMessages.length;

        try {
          const res = await fetch("/api/agent/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: requestMessages, leadId: leadId || undefined, language }),
            signal: controller.signal,
          });
          const data = (await res.json().catch(() => ({}))) as ChatResponse;
          if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
          const reply = typeof data.reply === "string" ? data.reply.trim() : "";
          if (!reply) throw new Error("Assistant returned an empty reply");

          const options = normalizeOptions(data.options, data.extracted?.intent ?? null);
          setMeta((prev) => ({
            ...prev,
            [assistantIndex]: {
              provider: data.provider ?? "openrouter",
              modelUsed: data.modelUsed ?? "openrouter/free",
              options,
              costAmount: data.costAmount,
              currency: data.currency,
            },
          }));
          commitMessages([...requestMessages, { role: "assistant", content: reply }]);
          setExtracted((data.extracted as Extracted | null) ?? null);
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") break;
          setError(err instanceof Error ? err.message : "Failed to send message");
        } finally {
          setSending(false);
          abortRef.current = null;
        }
      }
    } finally {
      processingRef.current = false;
    }
  };

  const submit = (text?: string, clearInput = true) => {
    const content = (text ?? input).trim();
    if (!content) return;
    if (clearInput) setInput("");
    queueRef.current.push(content);
    void processQueue();
  };

  const playVoice = async (text: string, index: number) => {
    if (!text.trim()) return;
    setTts((prev) => ({ ...prev, [index]: { loading: true, playing: false } }));
    try {
      const res = await fetch("/api/agent/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }),
      });
      const data = (await res.json().catch(() => ({}))) as TtsResponse;
      if (!res.ok) {
        const detail = Array.isArray(data?.details)
          ? data.details.join(" | ")
          : data?.error ?? "Voice failed";
        throw new Error(detail);
      }
      const audio = new Audio(data.audio);
      audio.onended = () =>
        setTts((prev) => ({ ...prev, [index]: { loading: false, playing: false, label: data.label } }));
      await audio.play();
      setTts((prev) => ({
        ...prev,
        [index]: {
          loading: false,
          playing: true,
          label: data.costAmount ? formatInr(data.costAmount) : "—",
        },
      }));
    } catch (err) {
      setTts((prev) => ({
        ...prev,
        [index]: {
          loading: false,
          playing: false,
          error: err instanceof Error ? err.message : "Voice failed",
        },
      }));
    }
  };

  const sendVoiceNote = async (blob: Blob) => {
    setSttLoading(true);
    setSttError(null);
    try {
      const form = new FormData();
      const extension = blob.type.includes("ogg") ? "ogg" : blob.type.includes("wav") ? "wav" : "webm";
      form.append("file", blob, `voice-note.${extension}`);
      form.append("language", language);
      const res = await fetch("/api/agent/stt", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as { transcript?: string; error?: string };
      if (!res.ok) throw new Error(data?.error ?? "Speech-to-text failed");
      const transcript = typeof data.transcript === "string" ? data.transcript.trim() : "";
      if (!transcript) throw new Error("Speech-to-text returned an empty transcript");
      submit(transcript);
    } catch (err) {
      setSttError(err instanceof Error ? err.message : "Voice note failed");
    } finally {
      setSttLoading(false);
    }
  };

  const startRecording = async () => {
    setSttError(null);
    if (sttLoading) return;
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setSttError("Microphone recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const chunks: Blob[] = [];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        if (blob.size > 0) void sendVoiceNote(blob);
      };
      recorder.start();
      setIsRecording(true);
    } catch (err) {
      setSttError(err instanceof Error ? err.message : "Microphone permission was denied.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const toggleRecording = () => {
    if (isRecording) stopRecording();
    else void startRecording();
  };

  return (
    <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-warm-slate/80">Agent 2 · Live Message Lab</p>
          <h3 className="mt-1 text-lg font-semibold text-ink">Chat Simulator</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-champagne/20 bg-champagne-soft/60 px-2.5 py-1 text-[11px] font-medium text-warm-slate">
            Knowledge Base: {kbLoading ? "loading…" : `${knowledgeBase.length} active`}
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-champagne/20 bg-champagne-soft/60 px-2.5 py-1 text-[11px] font-medium text-warm-slate">
            <MessageSquare size={12} className="text-champagne" /> Provider: {providerName(activeProvider)} · USD
          </span>
        </div>
      </div>

      {kbError && (
        <DataErrorBanner
          message={`Could not load Knowledge Base: ${kbError}`}
          hint="Live mode needs Supabase table knowledge_base. Run supabase/knowledge_base.sql if it is missing."
        />
      )}
      {leadsError && <DataErrorBanner message={leadsError} hint="Could not load leads (live mode)." />}

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-warm-slate">Load lead (optional)</label>
          <select
            value={leadId}
            onChange={(e) => setLeadId(e.target.value)}
            disabled={leadsLoading}
            className="w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne disabled:opacity-60"
          >
            <option value="">— No specific lead (generic context) —</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-warm-slate">Language</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p.lang}
            type="button"
            onClick={() => {
              setLanguage(p.lang);
              setInput(p.msg);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-champagne/20 bg-champagne-soft/60 px-2.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-champagne"
          >
            <Languages size={12} /> {p.lang}
          </button>
        ))}
      </div>

      <div ref={threadRef} className="mt-3 h-72 space-y-2 overflow-y-auto rounded-xl border border-champagne/20 bg-champagne-soft/60 p-3">
        {messages.length === 0 && (
          <p className="py-8 text-center text-[12px] text-warm-slate/60">
            Start a conversation — pick a language/lead or type a buyer message.
          </p>
        )}
        {messages.map((m, i) => {
          const isAssistant = m.role === "assistant";
          return (
            <div key={i} className={`flex ${isAssistant ? "justify-start" : "justify-end"}`}>
              <div className={`max-w-[85%] ${isAssistant ? "w-full" : ""}`}>
                <div
                  className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                    isAssistant
                      ? "border border-champagne/20 bg-ivory/95 text-ink rounded-bl-sm"
                      : "bg-teal text-white rounded-br-sm"
                  }`}
                >
                  {m.content}
                </div>

                {isAssistant && (
                  <div
                    ref={i === messages.length - 1 ? lastAssistantRef : undefined}
                    className="mt-1.5 flex flex-wrap items-center gap-2"
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-champagne/20 bg-champagne-soft/60 px-2 py-0.5 text-[10px] font-medium text-warm-slate">
                      <MessageSquare size={12} className="text-champagne" />
                      Brain: {providerName(meta[i]?.provider)} · {meta[i]?.modelUsed ?? "openrouter/free"}
                    </span>
                    <button
                      type="button"
                      onClick={() => playVoice(m.content, i)}
                      disabled={!!tts[i]?.loading}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-champagne/20 bg-ivory/95 px-2 py-0.5 text-[10px] font-medium text-ink transition-colors hover:border-champagne disabled:opacity-50"
                    >
                      {tts[i]?.loading ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Mic size={12} className="text-champagne" />
                      )}
                      Play Voice (Sarvam)
                    </button>
                    {tts[i]?.error && (
                      <span className="text-[10px] text-rose-600">{tts[i].error}</span>
                    )}
                    {tts[i]?.playing && (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                        Voice: Sarvam · {tts[i].label ?? "—"}
                      </span>
                    )}
                  </div>
                )}

                {isAssistant && i === latestAssistantIndex && (meta[i]?.options?.length ?? 0) > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {meta[i].options.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => submit(option, false)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#111827] bg-ivory/95 px-3 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-champagne hover:bg-[#F3EBDD]"
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {sending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-[11px] text-warm-slate/80">
              <Loader2 size={12} className="animate-spin" /> Thinking…
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && submit()}
          placeholder="Type a buyer message…"
          className="flex-1 rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2.5 text-sm text-ink placeholder-warm-slate/70 outline-none focus:border-champagne focus:ring-1 focus:ring-champagne"
        />
        <button
          type="button"
          onClick={toggleRecording}
          disabled={sttLoading}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 ${
            isRecording
              ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
              : "border-champagne/20 bg-ivory/95 text-ink hover:border-champagne"
          }`}
        >
          {isRecording ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-600" />
              </span>
              Recording…
            </>
          ) : (
            <>
              <Mic size={16} />
              Mic
            </>
          )}
        </button>
        <button
          onClick={() => submit()}
          disabled={!input.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:opacity-50"
        >
          <Send size={16} />
          Send
        </button>
      </div>

      {sttLoading && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-warm-slate/80">
          <Loader2 size={12} className="animate-spin" /> Transcribing voice note…
        </div>
      )}
      {sttError && (
        <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {sttError}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr]">
        <SarvamVoiceAgent
          language={language}
          leadId={leadId}
          knowledgeBase={knowledgeBase}
          kbLoading={kbLoading}
          kbError={kbError}
        />
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-warm-slate/80">Extracted Qualification</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <QualPill icon={Languages} label="Language" value={extracted?.language ?? "—"} />
            <QualPill icon={User} label="Intent" value={extracted?.intent ?? "—"} />
            <QualPill
              icon={MessageSquare}
              label="Budget"
              value={
                extracted?.budget?.amount != null
                  ? `${extracted.budget.amount.toLocaleString("en-US")} ${extracted.budget.currency ?? ""}`
                  : "—"
              }
            />
            <QualPill icon={MessageSquare} label="Phone" value={extracted?.phone ?? "—"} />
            <QualPill icon={MessageSquare} label="Email" value={extracted?.email ?? "—"} />
          </div>
          <p className="mt-2 text-[10px] text-warm-slate/60">
            Extractions come from the live assistant reply; nothing is pre-filled.
          </p>
        </div>
      </div>
    </div>
  );
}

type Transcript = { role: "assistant" | "user"; text: string };
type VoiceSessionState = "Idle" | "Connecting" | "Connected" | "Listening" | "Speaking" | "Ended" | "Error";
type Status = "Idle" | "Connecting" | "Listening" | "Speaking" | "Ended";

function providerName(provider?: string): string {
  return provider === "gemini" ? "Gemini" : "OpenRouter";
}

/** Plain-text Knowledge Base block passed to the Sarvam Samvaad agent. */
function buildVoiceKnowledgeBase(items: KnowledgeBaseItem[]): string {
  if (items.length === 0) return "No active Knowledge Base rows available. Do not quote any price.";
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

type VoiceStatus = "Idle" | "Connecting" | "Connected" | "Listening" | "Speaking" | "Ended" | "Error";

/**
 * Live 2-way Sarvam Voice Agents (Samvaad) browser call.
 *
 * The browser runs the official Web SDK (`ConversationAgent` + `BrowserAudioInterface`)
 * with `apiKey: ""` and `baseUrl: "/api/agent/sarvam-session/"` (trailing slash).
 * The SDK builds `${baseUrl}orgs/...`, so the catch-all route forwards the joined
 * path; `X-API-Key` is added server-side and never reaches the client.
 */
export function SarvamVoiceAgent({
  language,
  leadId,
  knowledgeBase,
  kbLoading,
  kbError,
}: {
  language: string;
  leadId: string;
  knowledgeBase: KnowledgeBaseItem[];
  kbLoading: boolean;
  kbError: string | null;
}) {
  const [status, setStatus] = useState<VoiceStatus>("Idle");
  const [transcript, setTranscript] = useState<Transcript[]>([]);
  const [error, setError] = useState<string | null>(null);

  const statusRef = useRef<VoiceStatus>("Idle");
  const agentRef = useRef<ConversationAgent | null>(null);
  const audioInterfaceRef = useRef<BrowserAudioInterface | null>(null);
  const transcriptRef = useRef<Transcript[]>([]);

  // Safety watchdog: if the agent reports SPEAKING but no audio chunk /
  // barge-in event arrives for a while, drop the badge back to LISTENING
  // without tearing down the WebSocket (avoids the stuck-SPEAKING hang).
  const lastAudioAtRef = useRef<number>(Date.now());
  const watchdogRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const SPEAKING_STALL_MS = 6000;

  const ensureWatchdog = () => {
    if (watchdogRef.current) return;
    watchdogRef.current = setInterval(() => {
      if (statusRef.current !== "Speaking") return;

      // Never stop or mute mic tracks while the agent speaks; the SDK owns the
      // stream. Diagnostic-only access via a type-guarded cast (no private access).
      const audio = audioInterfaceRef.current as unknown as {
        getMediaStream?: () => MediaStream | undefined;
      };
      try {
        const stream = audio.getMediaStream?.();
        stream?.getTracks().forEach((track: MediaStreamTrack) => {
          if (track.readyState !== "live") {
            console.debug("[SarvamVoiceAgent] non-live mic track", track.readyState);
          }
        });
      } catch {
        // Diagnostic only — never break the call.
      }

      if (Date.now() - lastAudioAtRef.current < SPEAKING_STALL_MS) return;
      console.debug("[SarvamVoiceAgent] speaking stall — resetting to LISTENING (socket kept open)", {
        silentForMs: Date.now() - lastAudioAtRef.current,
      });
      setStatus("Listening");
    }, 1000);
  };

  const stopWatchdog = () => {
    if (watchdogRef.current) {
      clearInterval(watchdogRef.current);
      watchdogRef.current = null;
    }
  };

  const appendTurn = (role: "user" | "assistant", text: string) => {
    if (!text.trim()) return;
    const next = [...transcriptRef.current, { role, text }];
    transcriptRef.current = next;
    setTranscript(next);
  };

  const cleanup = async () => {
    const agent = agentRef.current;
    const audio = audioInterfaceRef.current;
    agentRef.current = null;
    audioInterfaceRef.current = null;
    if (audio) {
      try {
        await audio.stop();
      } catch {
        // ignore
      }
    }
    if (agent) {
      try {
        await agent.stop();
      } catch {
        // ignore
      }
    }
    stopWatchdog();
  };

  useEffect(() => {
    return () => {
      void cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startVoiceCall = async () => {
    setError(null);
    setStatus("Connecting");
    setTranscript([]);
    transcriptRef.current = [];

    const sessionId = leadId || `voice-${Date.now()}`;

    try {
      if (typeof window === "undefined") throw new Error("Voice requires a browser context");
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access is not available in this browser");
      }

      // Unlock audio in the click gesture before any await.
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          const unlockCtx = new Ctx();
          void unlockCtx.resume();
          console.info("[SarvamVoiceAgent] audio context unlocked", { state: unlockCtx.state });
          window.setTimeout(() => void unlockCtx.close().catch(() => undefined), 1000);
        }
      } catch (audioCtxErr) {
        console.warn("[SarvamVoiceAgent] audio context unlock warning (continuing)", audioCtxErr);
      }

      // Request mic permission in the same user click gesture.
      // The SDK also requests the mic, but it does that after the WebSocket opens.
      // This probe makes the permission available now; we stop the probe tracks at once.
      console.info("[SarvamVoiceAgent] requesting microphone permission");
      const micProbe = await navigator.mediaDevices.getUserMedia({ audio: true });
      const probeTracks = micProbe.getAudioTracks();
      console.info("[SarvamVoiceAgent] microphone permission granted", {
        trackCount: probeTracks.length,
        tracks: probeTracks.map((t) => ({ label: t.label, readyState: t.readyState, enabled: t.enabled })),
      });
      probeTracks.forEach((t) => t.stop());

      // Use the SDK's default constructor/constraints: BrowserAudioInterface
      // already applies its own getUserMedia fallbacks (sampleRate -> base
      // constraints -> { audio: true }), so passing strict device constraints
      // can only cause failures. No custom sampleRate/constraints here.
      const audioInterface = new BrowserAudioInterface();
      audioInterfaceRef.current = audioInterface;

      const configRes = await fetch("/api/agent/sarvam-config", { cache: "no-store" });
      const configJson = (await configRes.json().catch(() => ({}))) as {
        org_id?: string;
        workspace_id?: string;
        app_id?: string;
        error?: string;
      };
      if (!configRes.ok || !configJson.org_id || !configJson.app_id) {
        throw new Error(configJson?.error ?? "Sarvam Samvaad configuration is unavailable");
      }
      console.info("[SarvamVoiceAgent] config loaded", {
        hasOrgId: Boolean(configJson.org_id),
        hasWorkspaceId: Boolean(configJson.workspace_id),
        hasAppId: Boolean(configJson.app_id),
        appId: configJson.app_id,
      });

      const agent = new ConversationAgent({
        apiKey: "",
        baseUrl: "/api/agent/sarvam-session/",
        config: {
          org_id: configJson.org_id,
          workspace_id: configJson.workspace_id ?? "",
          app_id: configJson.app_id,
          user_identifier: sessionId,
          user_identifier_type: "custom",
          interaction_type: InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
          initial_language_name: (
            ["English", "Hindi", "Kannada", "Malayalam", "Marathi"].includes(language)
              ? language
              : "English"
          ) as never,
        },
        audioInterface,
        platform: "browser",
        stateCallback: (state: AgentState, previousState: AgentState) => {
          const mapped: VoiceStatus =
            state === AgentState.IDLE
              ? "Idle"
              : state === AgentState.CONNECTING
              ? "Connecting"
              : state === AgentState.CONNECTED
              ? "Connected"
              : state === AgentState.LISTENING
              ? "Listening"
              : state === AgentState.SPEAKING
              ? "Speaking"
              : state === AgentState.ERROR
              ? "Error"
              : "Ended";
          statusRef.current = mapped;
          setStatus(mapped);
          console.info("[SarvamVoiceAgent] state", { state, previousState, mapped });
        },
        eventCallback: async (event: ServerEventBase) => {
          console.debug("[SarvamVoiceAgent] event", { type: (event as { type?: string }).type });
          const eventType = (event as { type?: string }).type;
          const eventTypeStr = String(eventType ?? "");
          if (
            eventTypeStr.includes("speech_end") ||
            eventTypeStr.includes("user_interrupt") ||
            eventTypeStr.includes("listening") ||
            eventTypeStr === "agent_speech_end" ||
            eventTypeStr === "turn_end"
          ) {
            lastAudioAtRef.current = Date.now();
            // Only clear SPEAKING when the agent is actually done talking; keep
            // the socket and mic stream alive for barge-in.
            setStatus((prev) => (prev === "Speaking" ? "Listening" : prev));
          }
        },
        transcriptCallback: async (msg: ServerTranscriptMsg) => {
          console.info("[SarvamVoiceAgent] transcript", { role: msg.role, hasContent: Boolean(msg.content) });
          lastAudioAtRef.current = Date.now();
          const role = msg.role === "user" ? "user" : "assistant";
          appendTurn(role, msg.content ?? "");
        },
        startCallback: async () => {
          console.info("[SarvamVoiceAgent] start callback");
          setStatus("Connected");
        },
        endCallback: async () => {
          console.info("[SarvamVoiceAgent] end callback");
          await cleanup();
          stopWatchdog();
          setStatus("Ended");
        },
      });

      agentRef.current = agent;
      // Never let unmute() block startup or the mic: fire-and-forget and log only.
      try {
        agent.unmute();
        console.info("[SarvamVoiceAgent] unmute requested");
      } catch (unmuteErr) {
        console.warn("[SarvamVoiceAgent] unmute failed (ignored)", unmuteErr);
      }
      statusRef.current = "Connecting";
      setStatus("Connecting");
      ensureWatchdog();
      console.info("[SarvamVoiceAgent] starting session", { sessionId });
      await agent.start();
      // start() resolves once the signed URL is fetched; wait briefly for the socket.
      const connected = await agent.waitForConnect(10);
      console.info("[SarvamVoiceAgent] waitForConnect result", { connected, state: agent.getState() });
      if (!connected) {
        throw new Error("Voice session did not connect within 10 seconds");
      }
      // Do not force "Connected" here; stateCallback maps real SDK states (Connected/Listening/Speaking).
    } catch (err) {
      // Log the full error (name/message/stack) for diagnosis and surface the
      // real error name/message in the UI instead of guessing at mic permissions.
      const errName = err instanceof Error ? err.name : typeof err;
      const errMessage = err instanceof Error ? err.message : String(err);
      const errStack = err instanceof Error ? err.stack : undefined;
      console.error("[SarvamVoiceAgent] voice call failed", {
        name: errName,
        message: errMessage,
        stack: errStack,
        cause: (err as Error | undefined)?.cause,
      });

      await cleanup();
      setError(`${errName}: ${errMessage}`);
      setStatus("Error");
    }
  };

  const handleStop = async () => {
    await cleanup();
    stopWatchdog();
    setStatus("Ended");
  };

  const isLive = status === "Connecting" || status === "Connected" || status === "Listening" || status === "Speaking";

  return (
    <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-warm-slate/80">Agent 2 · Live Voice (Sarvam)</p>
          <h3 className="mt-1 text-lg font-semibold text-ink">Browser Voice Test</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-champagne/20 bg-champagne-soft/60 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-warm-slate">
          Voice: Samvaad
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            status === "Error"
              ? "border-rose-300 bg-rose-50 text-rose-700"
              : isLive
              ? "border-emerald-300 bg-teal-soft text-emerald"
              : "border-champagne/20 bg-champagne-soft/60 text-warm-slate"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              status === "Error"
                ? "bg-rose-500"
                : isLive
                ? "bg-teal-soft animate-pulse"
                : "bg-warm-slate/50"
            }`}
          />
          {status}
        </span>
        <span className="text-[11px] text-warm-slate/80">Language: {language}</span>
        {leadId && <span className="text-[11px] text-warm-slate/80">Lead: {leadId}</span>}
        <span className="text-[11px] text-warm-slate/80">
          Knowledge Base: {kbLoading ? "loading…" : `${knowledgeBase.length} active`}
        </span>
      </div>

      <div className="mt-3 h-48 space-y-2 overflow-y-auto rounded-xl border border-champagne/20 bg-champagne-soft/60 p-3">
        {transcript.length === 0 && (
          <p className="py-6 text-center text-[12px] text-warm-slate/60">
            Start the voice test to talk to the Sarvam Samvaad agent in real time.
          </p>
        )}
        {transcript.map((t, i) => (
          <div key={i} className={`flex ${t.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                t.role === "user"
                  ? "bg-teal text-white rounded-br-sm"
                  : "border border-champagne/20 bg-ivory/95 text-ink rounded-bl-sm"
              }`}
            >
              {t.text}
            </div>
          </div>
        ))}
      </div>

      {kbError && (
        <p className="mt-2 text-sm text-rose-600">
          Knowledge Base context is unavailable in live mode — voice test is paused until it loads.
        </p>
      )}
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {!isLive ? (
          <button
            onClick={startVoiceCall}
            disabled={isLive || kbLoading || Boolean(kbError)}
            title={kbError ? "Fix the Knowledge Base error above before starting." : undefined}
            className="inline-flex items-center gap-2 rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:opacity-50"
          >
            <Mic size={16} />
            Start Voice Test
          </button>
        ) : (
          <button
            onClick={handleStop}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rose-700"
          >
            <PhoneOff size={16} />
            End Voice Test
          </button>
        )}
      </div>
    </div>
  );
}

export function AIAgentsHubTab() {
  const [activeAgent, setActiveAgent] = useState<"whatsapp" | "chat">("whatsapp");
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/integrations/status")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setStatus(data.status ?? null);
      })
      .catch(() => {
        if (!cancelled) setStatus(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const metaLive = status?.META_ACCESS_TOKEN ?? false;
  const whatsappLive = Boolean(
    status?.WHATSAPP || status?.SARVAM_API_KEY
  );

  const { data: msgData, loading: transcriptsLoading, error: transcriptsError } =
    useApiData<{ messages: AgentMessage[]; mode: "live" | "mock" }>("/api/agent-messages");

  const transcripts: TranscriptItem[] = (msgData?.messages ?? []).map((m, i) => ({
    id: m.id ?? `msg-${i}`,
    language: m.language ?? "Unknown",
    lead: m.lead_id ?? "Unknown lead",
    channel: m.channel === "voice_call" ? "Voice Call" : "WhatsApp",
    duration: m.recording_url ? "Recorded" : "—",
    text: m.transcript || m.summary || "No transcript available.",
  }));

  return (
    <div className="space-y-6">
      {/* Connected status */}
      <div className="glass-card p-6 rounded-xl border border-champagne/20">
        <p className="text-[11px] font-medium text-warm-slate uppercase tracking-wider mb-3">AI Agents Hub — RostaReef.AI</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="glass-card p-3 rounded-xl">
            <p className="text-xs font-medium text-amber-400">Meta Ads Planner</p>
            <p className="text-sm font-medium text-ink">{metaLive ? "Live" : "Demo Mode"}</p>
          </div>
          <div className="glass-card p-3 rounded-xl">
            <p className="text-xs font-medium text-emerald-400">WhatsApp & Voice Screening</p>
            <p className="text-sm font-medium text-ink">{whatsappLive ? "Live" : "Demo Mode"}</p>
          </div>
        </div>
      </div>

      {/* Agent selector */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveAgent("whatsapp")}
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${
            activeAgent === "whatsapp"
              ? "bg-teal-soft text-black hover:bg-emerald-400"
              : "bg-champagne-soft/60 border border-champagne/20 text-warm-slate hover:text-ink hover:border-champagne/30"
          }`}
        >
          WhatsApp & Voice Screening
        </button>
        <button
          onClick={() => setActiveAgent("chat")}
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${
            activeAgent === "chat"
              ? "bg-teal text-white hover:bg-teal-hover"
              : "bg-champagne-soft/60 border border-champagne/20 text-warm-slate hover:text-ink hover:border-champagne/30"
          }`}
        >
          Live Chat
        </button>
      </div>

      {activeAgent === "chat" ? (
        <LiveMessageLab />
      ) : (
        <WhatsAppVoiceScreeningAgent onOpenTranscripts={() => setDrawerOpen(true)} />
      )}

      <TranscriptDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        transcripts={transcripts}
        loading={transcriptsLoading}
        error={transcriptsError}
      />
    </div>
  );
}
