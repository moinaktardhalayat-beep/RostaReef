import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Catch-all proxy for the Sarvam Voice Agents Web SDK.
 *
 * The SDK builds `${baseUrl}orgs/{org}/workspaces/{workspace}/apps/{app}/url`,
 * so with baseUrl "/api/agent/sarvam-session/" it calls
 *   /api/agent/sarvam-session/orgs/{org}/workspaces/{workspace}/apps/{app}/url?...
 * This route joins the catch-all segments and forwards them to
 *   ${SARVAM_VOICE_AGENTS_BASE_URL || "https://apps.sarvam.ai/api/app-runtime"}/orgs/...
 * (the SDK's default base URL is https://apps.sarvam.ai/api/app-runtime/, so
 * /orgs/... is appended after it; if the path already contains /app-runtime it
 * is not duplicated).
 *
 * The API key is added server-side only (never returned to the client).
 * Docs: https://docs.sarvam.ai/voice-agents/deploy/sdks/web.md (baseUrl + apiKey:"")
 */

const BASE_URL = (
  process.env.SARVAM_VOICE_AGENTS_BASE_URL || "https://apps.sarvam.ai/api/app-runtime"
).replace(/\/+$/, "");
const API_KEY = process.env.SARVAM_VOICE_AGENTS_API_KEY;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  return proxy(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  return proxy(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  return proxy(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  return proxy(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  return proxy(request, context);
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  if (!API_KEY) {
    return NextResponse.json(
      { error: "Sarvam Voice Agents is not configured (missing SARVAM_VOICE_AGENTS_API_KEY)", code: "SARVAM_VOICE_AGENTS_UNAVAILABLE" },
      { status: 503 }
    );
  }

  const { path } = await context.params;
  const joined = (path ?? []).filter((segment) => segment.length > 0).join("/");

  // Avoid a double /app-runtime when the path already includes the prefix.
  const pathHasRuntimePrefix = /(^|\/)app-runtime(\/|$)/.test(joined);
  const normalizedPath = pathHasRuntimePrefix
    ? joined.replace(/^\/?app-runtime\/?/, "")
    : joined;
  const target = `${BASE_URL}/${normalizedPath}${request.nextUrl.search}`;

  const headers = new Headers();
  headers.set("X-API-Key", API_KEY);
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const accept = request.headers.get("accept");
  if (accept) headers.set("Accept", accept);

  const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();

  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    const upstreamContentType = upstream.headers.get("content-type");
    if (upstreamContentType) responseHeaders.set("content-type", upstreamContentType);
    responseHeaders.set("cache-control", "no-store");

    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sarvam proxy request failed";
    return NextResponse.json({ error: message, code: "SARVAM_PROXY_ERROR" }, { status: 502 });
  }
}