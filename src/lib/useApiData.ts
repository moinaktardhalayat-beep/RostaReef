"use client";

import { useEffect, useState } from "react";
import { useDataMode } from "@/components/DataModeToggle";

export type ApiResult<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  mode: "live" | "mock" | null;
  refreshKey: number;
  refetch: () => void;
};

/**
 * Fetch a JSON endpoint and refetch whenever the data mode or refresh key changes.
 * Returns the parsed `payload` object and surfaces `SUPABASE_UNAVAILABLE` errors.
 */
export function useApiData<T>(url: string): ApiResult<T> {
  const { mode } = useDataMode();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [localRefresh, setLocalRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}&r=${localRefresh}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        let json: unknown = null;
        let parseError: string | null = null;
        try {
          json = await res.json();
        } catch (err) {
          parseError = err instanceof Error ? err.message : String(err);
        }
        if (cancelled) return;
        if (!res.ok) {
          const body = json as { code?: string; error?: string } | null;
          const msg =
            body?.code === "SUPABASE_UNAVAILABLE"
              ? `Live data unavailable: ${body.error ?? "Supabase error"}`
              : body?.error ?? `Request failed (${res.status})`;
          if (parseError) {
            console.error(`[useApiData] ${url} non-OK response body not JSON (${parseError})`, {
              status: res.status,
              body: json ?? null,
            });
            setError(`Request failed (${res.status}): response was not JSON (${parseError})`);
          } else {
            setError(msg);
          }
          setData(null);
          return;
        }
        if (parseError) {
          console.error(`[useApiData] ${url} returned non-JSON body`, parseError);
          setError(`Request failed (${res.status}): invalid JSON response (${parseError})`);
          setData(null);
          return;
        }
        setData(json as T);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const detail = err instanceof Error ? err.message : String(err);
        console.error(`[useApiData] ${url} failed`, err);
        setError(`Network error while loading data: ${detail}`);
        setData(null);
      })
      .finally(() => {
        clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [url, mode, localRefresh]);

  return { data, loading, error, mode, refreshKey: localRefresh, refetch: () => setLocalRefresh((k) => k + 1) };
}
