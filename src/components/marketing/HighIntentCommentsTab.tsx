"use client";

import { useState } from "react";
import { UserPlus, Loader2 } from "lucide-react";
import { useApiData } from "@/lib/useApiData";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import type { SocialComment } from "@/types";

export function HighIntentCommentsTab() {
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const live = useApiData<{
    facebook: { connected: boolean; error?: string; posts?: unknown[] };
    instagram: { connected: boolean; error?: string; media?: unknown[] };
    youtube: { connected: boolean; error?: string; videos?: unknown[] };
    highIntentComments: Array<{
      id: string;
      platform: "facebook" | "instagram" | "youtube";
      author: string;
      text: string;
      timestamp: string;
      postUrl: string;
      intentScore: "high" | "medium";
      matchedKeywords: string[];
    }>;
  }>("/api/marketing/social");

  const { data, loading, error } = useApiData<{ comments: SocialComment[]; mode: "live" | "mock" }>(
    "/api/social-comments"
  );

  const liveComments = live.data?.highIntentComments ?? [];
  const comments: SocialComment[] = liveComments.map((c) => ({
    id: c.id,
    platform: c.platform,
    author_handle: c.author,
    comment_text: c.text,
    detected_language: "—",
    intent_score: c.intentScore === "high" ? 100 : 50,
    is_high_intent: c.intentScore === "high",
    matched_keywords: c.matchedKeywords,
    post_url: c.postUrl,
    created_at: c.timestamp,
  })) as unknown as SocialComment[];

  const liveLoading = live.loading && !live.data;
  const liveError = live.error ?? null;

  const highIntentComments = comments.filter((c) => c.is_high_intent);
  const totalIntentScore = highIntentComments.reduce((sum, c) => sum + c.intent_score, 0);
  const avgIntentScore =
    highIntentComments.length > 0
      ? (totalIntentScore / highIntentComments.length).toFixed(1)
      : "—";

  async function convertToLead(commentId: string) {
    setConvertingId(commentId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/comments/${commentId}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        setFeedback(`Converted "${comments.find((c) => c.id === commentId)?.author_handle ?? "lead"}" into a lead.`);
      } else {
        const data = await res.json().catch(() => ({}));
        setFeedback(data?.error ?? "Conversion failed.");
      }
    } catch {
      setFeedback("Conversion failed.");
    } finally {
      setConvertingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {liveLoading && (
        <div className="flex items-center justify-center rounded-2xl border border-champagne/20 bg-ivory/95 p-8 text-sm text-warm-slate/80">
          <Loader2 size={16} className="mr-2 animate-spin" /> Loading live comments from Facebook, Instagram &amp; YouTube…
        </div>
      )}
      {!liveLoading && liveError && (
        <DataErrorBanner message={liveError} hint="Check the social API credentials in the server environment (META_ACCESS_TOKEN / YOUTUBE_API_KEY) and retry." />
      )}
      {live.data && liveComments.length === 0 && !liveError && (
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-8 text-center text-sm text-warm-slate/80">
          No high-intent comments in live data from connected platforms.
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">High-Intent Comments</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{highIntentComments.length}</p>
        </div>
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Avg Intent Score</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{avgIntentScore}/100</p>
        </div>
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Total Comments</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{comments.length}</p>
        </div>
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Converted</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald">
            {comments.filter((c) => c.converted_lead_id).length}
          </p>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center rounded-2xl border border-champagne/20 bg-ivory/95 p-8 text-sm text-warm-slate/80">
          <Loader2 size={16} className="mr-2 animate-spin" /> Loading comments…
        </div>
      )}
      {!loading && error && (
        <DataErrorBanner
          message={error}
          hint="Run supabase/schema.sql in your Supabase SQL Editor once, then retry — or switch to Demo (Mock) to preview sample comments."
        />
      )}
      {!loading && !error && comments.length === 0 && (
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-8 text-center text-sm text-warm-slate/80">
          No social comments in Supabase yet.
        </div>
      )}
      {!loading && !error && comments.length > 0 && (
        <div className="max-h-96 space-y-4 overflow-y-auto">
          {comments.map((comment) => {
            const isHigh = comment.is_high_intent;
            return (
              <div
                key={comment.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isHigh ? "border-rose-200 bg-rose-50/50" : "border-champagne/20 bg-ivory"
                }`}
              >
                <div className="mb-2 flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {comment.author_handle ?? "Unknown"} on {(comment.platform ?? "").toUpperCase() || "UNKNOWN"}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-warm-slate/80">
                      {comment.detected_language ?? "—"} • Intent: {comment.intent_score ?? 0}/100
                    </p>
                  </div>
                  <span className={`text-xs font-medium ${isHigh ? "text-rose-700" : "text-emerald"}`}>
                    {isHigh ? "HIGH INTENT" : "LOW"}
                  </span>
                </div>

                {comment.post_title && <p className="mb-1 text-[11px] text-warm-slate/80">{comment.post_title}</p>}
                <p className="mb-2 text-sm leading-relaxed text-ink line-clamp-3">{comment.comment_text ?? ""}</p>

                <div className="text-[10px] text-warm-slate">{comment.intent_reason ?? ""}</div>

                <button
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-champagne/20 bg-champagne-soft/60 px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-champagne disabled:opacity-50"
                  onClick={() => convertToLead(comment.id)}
                  disabled={convertingId === comment.id}
                >
                  <UserPlus size={16} />
                  {convertingId === comment.id ? "Converting..." : "Convert to Lead"}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {feedback && <p className="text-center text-sm font-medium text-emerald">{feedback}</p>}
      {live.data && (
        <p className="text-[11px] text-warm-slate/80">
          Live platforms: FB {live.data.facebook.connected ? "connected" : "—"} · IG{" "}
          {live.data.instagram.connected ? "connected" : "—"} · YT{" "}
          {live.data.youtube.connected ? "connected" : "—"}
        </p>
      )}
    </div>
  );
}
