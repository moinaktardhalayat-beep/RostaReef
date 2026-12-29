"use client";

import { useApiData } from "@/lib/useApiData";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import type { SocialMetricDaily } from "@/types";

type LiveSocialPayload = {
  facebook: {
    connected: boolean;
    error?: string;
    stats?: { name?: string; fanCount?: number; followersCount?: number };
    posts?: Array<{ id: string; message: string; createdTime: string; permalinkUrl: string; likes: number; comments: number }>;
  };
  instagram: {
    connected: boolean;
    error?: string;
    stats?: { username?: string; followersCount?: number; mediaCount?: number };
    media?: Array<{ id: string; caption: string; timestamp: string; permalink: string; likes: number; comments: number }>;
  };
  youtube: {
    connected: boolean;
    error?: string;
    stats?: { subscriberCount?: number; viewCount?: number; videoCount?: number };
    videos?: Array<{ id: string; title: string; publishedAt: string; commentCount: number }>;
  };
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
};

type SocialMetricsPayload = { metrics: SocialMetricDaily[]; mode: "live" | "mock" };

export function SocialAnalyticsTab() {
  const live = useApiData<LiveSocialPayload>("/api/marketing/social");
  const { data, loading, error } = useApiData<SocialMetricsPayload>("/api/analytics/social-metrics");
  const metrics = data?.metrics ?? [];

  const liveData = live.data;
  const liveConnected = Boolean(
    liveData &&
      (liveData.facebook.connected || liveData.instagram.connected || liveData.youtube.connected)
  );
  const liveError = live.error ?? liveData?.facebook?.error ?? liveData?.instagram?.error ?? liveData?.youtube?.error ?? null;

  const fb = liveData?.facebook;
  const ig = liveData?.instagram;
  const yt = liveData?.youtube;

  const totalFollowers = (fb?.stats?.followersCount ?? 0) || (ig?.stats?.followersCount ?? 0) || 0;
  const totalPosts = (fb?.posts?.length ?? 0) + (ig?.media?.length ?? 0);
  const totalComments = (fb?.posts ?? []).reduce((sum, p) => sum + (p.comments ?? 0), 0);
  const totalEngagement =
    (fb?.posts ?? []).reduce((sum, p) => sum + (p.likes ?? 0) + (p.comments ?? 0), 0) +
    (ig?.media ?? []).reduce((sum, m) => sum + (m.likes ?? 0) + (m.comments ?? 0), 0);
  const totalViews = (fb?.posts ?? []).reduce((sum, p) => sum + (p.likes ?? 0), 0);
  const totalLikes = (ig?.media ?? []).reduce((sum, m) => sum + (m.likes ?? 0), 0);

  const highIntent = liveData?.highIntentComments ?? [];

  const latestDate = metrics[0]?.date ?? null;
  const latest = metrics.filter((m) => m.date === latestDate);

  return (
    <div className="space-y-6">
      {!liveData && (
        <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Live social platforms</p>
          {live.loading ? (
            <p className="mt-1 text-sm text-warm-slate/80">Loading Facebook / Instagram / YouTube…</p>
          ) : (
            <p className="mt-1 text-sm text-warm-slate/80">
              {liveConnected
                ? "Live data available."
                : liveError
                ? `Live data unavailable: ${liveError}`
                : "No live social platform configured — set META_PAGE_ID / META_IG_USER_ID / YOUTUBE_CHANNEL_ID."}
            </p>
          )}
        </div>
      )}

      {liveData && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Followers</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalFollowers.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(27,36,44,0.04)]">
            <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Posts / Media</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalPosts.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Comments</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalComments.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(27,36,44,0.04)]">
            <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Engagement</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalEngagement.toLocaleString()}</p>
          </div>
        </div>
      )}

      {liveData && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Facebook Page</p>
              <span className={`text-[10px] font-medium ${fb?.connected ? "text-emerald" : "text-warm-slate/70"}`}>
                {fb?.connected ? "Live" : fb?.error ?? "Not configured"}
              </span>
            </div>
            {fb?.connected ? (
              <>
                <p className="text-sm font-medium text-ink">{fb.stats?.name ?? "Page"}</p>
                <p className="text-[11px] text-warm-slate/80">
                  {fb.stats?.fanCount ?? 0} fans • {fb.stats?.followersCount ?? 0} followers
                </p>
                <ul className="mt-2 space-y-1 text-[11px] text-warm-slate">
                  {(fb.posts ?? []).slice(0, 5).map((post) => (
                    <li key={post.id} className="truncate">{post.message.slice(0, 80) || "(no message)"}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-[11px] text-warm-slate/80">{fb?.error ?? "Not configured"}</p>
            )}
          </div>

          <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(27,36,44,0.04)]">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Instagram Business</p>
              <span className={`text-[10px] font-medium ${ig?.connected ? "text-emerald" : "text-warm-slate/70"}`}>
                {ig?.connected ? "Live" : ig?.error ?? "Not configured"}
              </span>
            </div>
            {ig?.connected ? (
              <>
                <p className="text-sm font-medium text-ink">@{ig.stats?.username ?? "Instagram"}</p>
                <p className="text-[11px] text-warm-slate/80">
                  {ig.stats?.followersCount ?? 0} followers • {ig.stats?.mediaCount ?? 0} posts
                </p>
                <ul className="mt-2 space-y-1 text-[11px] text-warm-slate">
                  {(ig.media ?? []).slice(0, 5).map((item) => (
                    <li key={item.id} className="truncate">{item.caption.slice(0, 80) || "(no caption)"}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-[11px] text-warm-slate/80">{ig?.error ?? "Not configured"}</p>
            )}
          </div>

          <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(27,36,44,0.04)]">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">YouTube</p>
              <span className={`text-[10px] font-medium ${yt?.connected ? "text-emerald" : "text-warm-slate/70"}`}>
                {yt?.connected ? "Live" : yt?.error ?? "Not configured"}
              </span>
            </div>
            {yt?.connected ? (
              <>
                <p className="text-sm font-medium text-ink">Channel</p>
                <p className="text-[11px] text-warm-slate/80">
                  {yt.stats?.subscriberCount ?? 0} subs • {yt.stats?.videoCount ?? 0} videos
                </p>
                <ul className="mt-2 space-y-1 text-[11px] text-warm-slate">
                  {(yt.videos ?? []).slice(0, 5).map((video) => (
                    <li key={video.id} className="truncate">{video.title}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-[11px] text-warm-slate/80">{yt?.error ?? "Not configured"}</p>
            )}
          </div>
        </div>
      )}

      {liveData && highIntent.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-rose-700">High-intent comments</p>
          <ul className="mt-2 space-y-1 text-[11px] text-ink">
            {highIntent.slice(0, 8).map((comment) => (
              <li key={comment.id}>
                <span className="font-medium">{comment.author}</span> ({comment.platform}) — {comment.text.slice(0, 120)}
                {comment.matchedKeywords.length > 0 && (
                  <span className="ml-1 text-warm-slate/80">[{comment.matchedKeywords.join(", ")}]</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center rounded-2xl border border-champagne/20 bg-ivory/95 p-8 text-sm text-warm-slate/80">
          Loading social analytics…
        </div>
      )}
      {!loading && error && (
        <DataErrorBanner
          message={error}
          hint="Run supabase/schema.sql in your Supabase SQL Editor once, then retry — or switch to Demo (Mock) to preview sample data."
        />
      )}
      {!loading && !error && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Total Views</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalViews.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Total Likes</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalLikes.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Total Comments</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalComments.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <p className="text-xs font-medium uppercase tracking-wider text-warm-slate/80">Total Followers</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{totalFollowers.toLocaleString()}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {latest.map((m) => (
              <div key={m.id} className="flex h-64 flex-col rounded-2xl border border-champagne/20 bg-ivory/95 p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-warm-slate/80">{m.platform.toUpperCase()}</p>
                <div className="relative h-full rounded-lg bg-champagne-soft/60">
                  <div
                    className="absolute bottom-0 left-0 h-2 rounded-lg bg-champagne transition-all"
                    style={{ width: `${latest[0] ? (m.views / Math.max(1, latest[0].views)) * 100 : 0}%` }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[10px] text-warm-slate">
                  <span>{m.views.toLocaleString()} views</span>
                  <span>{m.likes.toLocaleString()} likes</span>
                  <span>{m.comments_total.toLocaleString()} comments</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
