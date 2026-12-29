import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Live social analytics + high-intent comments from:
 *  - Facebook Page (META_PAGE_ID / META_ACCESS_TOKEN)
 *  - Instagram Business (META_IG_USER_ID / META_ACCESS_TOKEN)
 *  - YouTube Data API v3 (YOUTUBE_API_KEY / YOUTUBE_CHANNEL_ID)
 *
 * Each platform is fetched independently, so a missing platform or a failed
 * request only affects that platform's `connected/error` fields. High-intent
 * comments are scored across everything fetched. No mock/fallback data.
 */

const META_VERSION = process.env.META_API_VERSION || "v21.0";
const META_TOKEN = process.env.META_ACCESS_TOKEN;
const META_PAGE_ID = process.env.META_PAGE_ID;
const META_IG_USER_ID = process.env.META_IG_USER_ID;
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const YOUTUBE_CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID;

const REAL_ESTATE_KEYWORDS = [
  "price",
  "cost",
  "budget",
  "payment plan",
  "installment",
  "down payment",
  "dm",
  "details",
  "brochure",
  "floor plan",
  "location",
  "viewing",
  "visit",
  "available",
  "interested",
  "whatsapp",
  "number",
  "call",
  "golden visa",
  "handover",
  "bedroom",
  "villa",
  "apartment",
  "studio",
  "roi",
  "yield",
] as const;

type IntentLevel = "high" | "medium";

type Platform = "facebook" | "instagram" | "youtube";

type HighIntentComment = {
  id: string;
  platform: Platform;
  author: string;
  text: string;
  timestamp: string;
  postUrl: string;
  intentScore: IntentLevel;
  matchedKeywords: string[];
};

type FacebookPost = {
  id: string;
  message: string;
  createdTime: string;
  permalinkUrl: string;
  likes: number;
  comments: number;
};

type InstagramMedia = {
  id: string;
  caption: string;
  timestamp: string;
  permalink: string;
  likes: number;
  comments: number;
};

type YouTubeVideo = {
  id: string;
  title: string;
  publishedAt: string;
  commentCount: number;
};

type PlatformResult<TStats, TItems> = {
  connected: boolean;
  error?: string;
  stats?: TStats;
  items?: TItems;
  comments?: HighIntentComment[];
};

function scoreIntent(text: string): { intentScore: IntentLevel; matchedKeywords: string[] } {
  const lower = text.toLowerCase();
  const matched = REAL_ESTATE_KEYWORDS.filter((keyword) => lower.includes(keyword));

  const explicitAsk = /\b(dm|whatsapp|call|number|phone|message)\b/.test(lower);
  const priceOrView = /\b(price|cost|budget|viewing|visit)\b/.test(lower);
  const hasSignal = matched.length > 0 || explicitAsk || priceOrView;

  if (!hasSignal) return { intentScore: "medium", matchedKeywords: [] };

  const high = matched.length >= 2 || explicitAsk || priceOrView;
  return { intentScore: high ? "high" : "medium", matchedKeywords: matched };
}

function toHighIntentComment(params: {
  id: string;
  platform: Platform;
  author: string;
  text: string;
  timestamp: string;
  postUrl: string;
}): HighIntentComment | null {
  const { intentScore, matchedKeywords } = scoreIntent(params.text);
  return {
    id: params.id,
    platform: params.platform,
    author: params.author,
    text: params.text,
    timestamp: params.timestamp,
    postUrl: params.postUrl,
    intentScore,
    matchedKeywords,
  };
}

async function metaGet(
  path: string,
  accessToken: string = META_TOKEN ?? ""
): Promise<unknown> {
  if (!accessToken) throw new Error("META_ACCESS_TOKEN is not configured");
  const separator = path.includes("?") ? "&" : "?";
  const res = await fetch(
    `https://graph.facebook.com/${META_VERSION}/${path}${separator}access_token=${encodeURIComponent(accessToken)}`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? `Meta API responded ${res.status}`);
  }
  return res.json();
}

/**
 * Resolve a Page Access Token for META_PAGE_ID via /me/accounts.
 * Falls back to META_ACCESS_TOKEN (and surfaces the exact Graph error) when no
 * matching page token is available.
 */
async function resolvePageAccessToken(): Promise<{ token: string; error?: string }> {
  if (!META_TOKEN) return { token: "", error: "META_ACCESS_TOKEN is not configured" };

  try {
    const accounts = (await metaGet(
      `me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(META_TOKEN)}`
    )) as { data?: Array<{ id?: string; name?: string; access_token?: string }> };

    const pages = accounts.data ?? [];
    const match = pages.find((page) => String(page.id) === META_PAGE_ID) ?? (pages.length === 1 ? pages[0] : undefined);
    if (match?.access_token) {
      return { token: match.access_token };
    }
    return {
      token: META_TOKEN,
      error: "No matching Page Access Token found; falling back to META_ACCESS_TOKEN",
    };
  } catch (err) {
    return {
      token: META_TOKEN,
      error: err instanceof Error ? err.message : "Failed to resolve Page Access Token",
    };
  }
}

async function fetchFacebook(): Promise<PlatformResult<Record<string, unknown>, FacebookPost[]>> {
  if (!META_TOKEN || !META_PAGE_ID) {
    return { connected: false, error: "META_ACCESS_TOKEN / META_PAGE_ID not configured" };
  }
  try {
    const pageToken = await resolvePageAccessToken();
    const pageAccessToken = pageToken.token;
    const statsRaw = (await metaGet(
      `${META_PAGE_ID}?fields=name,fan_count,followers_count`,
      pageAccessToken
    )) as {
      name?: string;
      fan_count?: number;
      followers_count?: number;
    };
    const postsRaw = (await metaGet(
      `${META_PAGE_ID}/posts?fields=id,message,created_time,permalink_url,shares,likes.summary(true),comments.summary(true){id,from,message,created_time}&limit=10`,
      pageAccessToken
    )) as { data?: Array<Record<string, any>> };

    const posts: FacebookPost[] = (postsRaw.data ?? []).map((post) => ({
      id: String(post.id ?? ""),
      message: typeof post.message === "string" ? post.message : "",
      createdTime: post.created_time ?? "",
      permalinkUrl: post.permalink_url ?? "",
      likes: post.likes?.summary?.total_count ?? 0,
      comments: post.comments?.summary?.total_count ?? 0,
    }));

    const comments: HighIntentComment[] = [];
    for (const post of postsRaw.data ?? []) {
      const commentItems = (post.comments?.data ?? []) as Array<{
        id?: string;
        from?: { name?: string };
        message?: string;
        created_time?: string;
      }>;
      for (const comment of commentItems) {
        if (!comment.message) continue;
        const scored = toHighIntentComment({
          id: `${post.id}:${comment.id ?? Math.random().toString(36).slice(2)}`,
          platform: "facebook",
          author: comment.from?.name ?? "Unknown",
          text: comment.message,
          timestamp: comment.created_time ?? "",
          postUrl: post.permalink_url ?? "",
        });
        if (scored) comments.push(scored);
      }
    }

    return {
      connected: true,
      stats: {
        name: statsRaw.name ?? "",
        fanCount: statsRaw.fan_count ?? 0,
        followersCount: statsRaw.followers_count ?? 0,
      },
      items: posts,
      comments,
    };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : "Facebook fetch failed",
    };
  }
}

async function fetchInstagram(): Promise<PlatformResult<Record<string, unknown>, InstagramMedia[]>> {
  if (!META_TOKEN || !META_IG_USER_ID) {
    return { connected: false, error: "META_ACCESS_TOKEN / META_IG_USER_ID not configured" };
  }
  try {
    const statsRaw = (await metaGet(`${META_IG_USER_ID}?fields=username,followers_count,media_count`)) as {
      username?: string;
      followers_count?: number;
      media_count?: number;
    };
    const mediaRaw = (await metaGet(
      `${META_IG_USER_ID}/media?fields=id,caption,timestamp,permalink,like_count,comments_count,comments{id,username,text,timestamp}&limit=10`
    )) as { data?: Array<Record<string, any>> };

    const media: InstagramMedia[] = (mediaRaw.data ?? []).map((item) => ({
      id: String(item.id ?? ""),
      caption: typeof item.caption === "string" ? item.caption : "",
      timestamp: item.timestamp ?? "",
      permalink: item.permalink ?? "",
      likes: item.like_count ?? 0,
      comments: item.comments_count ?? 0,
    }));

    const comments: HighIntentComment[] = [];
    for (const item of mediaRaw.data ?? []) {
      const commentItems = (item.comments?.data ?? []) as Array<{
        id?: string;
        username?: string;
        text?: string;
        timestamp?: string;
      }>;
      for (const comment of commentItems) {
        if (!comment.text) continue;
        const scored = toHighIntentComment({
          id: `${item.id}:${comment.id ?? Math.random().toString(36).slice(2)}`,
          platform: "instagram",
          author: comment.username ?? "Unknown",
          text: comment.text,
          timestamp: comment.timestamp ?? "",
          postUrl: item.permalink ?? "",
        });
        if (scored) comments.push(scored);
      }
    }

    return {
      connected: true,
      stats: {
        username: statsRaw.username ?? "",
        followersCount: statsRaw.followers_count ?? 0,
        mediaCount: statsRaw.media_count ?? 0,
      },
      items: media,
      comments,
    };
  } catch (err) {
    return { connected: false, error: err instanceof Error ? err.message : "Instagram fetch failed" };
  }
}

async function fetchYouTube(): Promise<PlatformResult<Record<string, unknown>, YouTubeVideo[]>> {
  if (!YOUTUBE_API_KEY || !YOUTUBE_CHANNEL_ID) {
    return { connected: false, error: "YOUTUBE_API_KEY / YOUTUBE_CHANNEL_ID not configured" };
  }
  try {
    const key = encodeURIComponent(YOUTUBE_API_KEY);
    const statsRaw = (await fetch(
      `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(YOUTUBE_CHANNEL_ID)}&key=${key}`,
      { cache: "no-store" }
    ).then((res) => {
      if (!res.ok) throw new Error(`YouTube API responded ${res.status}`);
      return res.json() as Promise<{ items?: Array<{ statistics?: Record<string, string> }> }>;
    }));

    const stats = statsRaw.items?.[0]?.statistics ?? {};
    const threadsRaw = (await fetch(
      `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&allThreadsRelatedToChannelId=${encodeURIComponent(
        YOUTUBE_CHANNEL_ID
      )}&maxResults=25&key=${key}`
    ).then((res) => {
      if (!res.ok) throw new Error(`YouTube API responded ${res.status}`);
      return res.json() as Promise<{
        items?: Array<{
          id?: string;
          snippet?: {
            topLevelComment?: {
              id?: string;
              snippet?: { authorDisplayName?: string; textDisplay?: string; publishedAt?: string };
            };
          };
        }>;
      }>;
    }));

    const videos: YouTubeVideo[] = (threadsRaw.items ?? []).map((thread, index) => ({
      id: thread.id ?? String(index),
      title: thread.snippet?.topLevelComment?.snippet?.textDisplay?.slice(0, 120) ?? "—",
      publishedAt: thread.snippet?.topLevelComment?.snippet?.publishedAt ?? "",
      commentCount: 0,
    }));

    const comments: HighIntentComment[] = [];
    for (const thread of threadsRaw.items ?? []) {
      const top = thread.snippet?.topLevelComment;
      if (!top?.snippet?.textDisplay) continue;
      const scored = toHighIntentComment({
        id: thread.id ?? top.id ?? Math.random().toString(36).slice(2),
        platform: "youtube",
        author: top.snippet.authorDisplayName ?? "Unknown",
        text: top.snippet.textDisplay,
        timestamp: top.snippet.publishedAt ?? "",
        postUrl: `https://youtu.be/${YOUTUBE_CHANNEL_ID}`,
      });
      if (scored) comments.push(scored);
    }

    return {
      connected: true,
      stats: {
        subscriberCount: Number(stats.subscriberCount ?? 0),
        viewCount: Number(stats.viewCount ?? 0),
        videoCount: Number(stats.videoCount ?? 0),
      },
      items: videos,
      comments,
    };
  } catch (err) {
    return { connected: false, error: err instanceof Error ? err.message : "YouTube fetch failed" };
  }
}

export async function GET(): Promise<Response> {
  try {
    const [facebook, instagram, youtube] = await Promise.all([
      fetchFacebook(),
      fetchInstagram(),
      fetchYouTube(),
    ]);

    const highIntentComments: HighIntentComment[] = [
      ...(facebook.comments ?? []),
      ...(instagram.comments ?? []),
      ...(youtube.comments ?? []),
    ].filter((comment) => comment.intentScore === "high" || comment.matchedKeywords.length > 0);

    return NextResponse.json(
      {
        facebook: {
          connected: facebook.connected,
          error: facebook.error,
          stats: facebook.stats,
          posts: facebook.items,
        },
        instagram: {
          connected: instagram.connected,
          error: instagram.error,
          stats: instagram.stats,
          media: instagram.items,
        },
        youtube: {
          connected: youtube.connected,
          error: youtube.error,
          stats: youtube.stats,
          videos: youtube.items,
        },
        highIntentComments,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Social fetch failed";
    return NextResponse.json({ error: message, code: "SOCIAL_FETCH_ERROR" }, { status: 502 });
  }
}