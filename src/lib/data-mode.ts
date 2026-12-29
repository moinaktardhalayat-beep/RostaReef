export type DataMode = "live" | "mock";

export const DATA_MODE_COOKIE = "crm_data_mode";
export const DEFAULT_MODE: DataMode = "live";

/** Parse an arbitrary cookie value into a safe DataMode (defaults to live). */
export function parseDataMode(value?: string | null): DataMode {
  return value === "mock" ? "mock" : "live";
}

/** Read the mode from a request's Cookie header (Route Handlers / Server Components). */
export function readDataModeFromRequest(request: Request): DataMode {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.split("; ").find((c) => c.startsWith(`${DATA_MODE_COOKIE}=`));
  if (!match) return DEFAULT_MODE;
  const raw = decodeURIComponent(match.slice(DATA_MODE_COOKIE.length + 1));
  return parseDataMode(raw);
}

/**
 * Read the mode from the incoming request in a Server Component / Route Handler.
 * Returns "live" when the cookie is absent (default) or malformed.
 */
export function modeFromCookieHeader(cookieHeader?: string | null): DataMode {
  if (!cookieHeader) return DEFAULT_MODE;
  const match = cookieHeader.split("; ").find((c) => c.startsWith(`${DATA_MODE_COOKIE}=`));
  if (!match) return DEFAULT_MODE;
  const raw = decodeURIComponent(match.slice(DATA_MODE_COOKIE.length + 1));
  return parseDataMode(raw);
}

/** Client-side read (browser). */
export function readDataModeClient(): DataMode {
  if (typeof document === "undefined") return DEFAULT_MODE;
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${DATA_MODE_COOKIE}=`));
  if (!match) return DEFAULT_MODE;
  return parseDataMode(decodeURIComponent(match.slice(DATA_MODE_COOKIE.length + 1)));
}

export function isLive(mode: DataMode): boolean {
  return mode === "live";
}

export function isMock(mode: DataMode): boolean {
  return mode === "mock";
}
