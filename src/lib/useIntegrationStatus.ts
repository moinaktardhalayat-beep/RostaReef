"use client";

import { useCallback, useEffect, useState } from "react";

export type IntegrationStatus = {
  SUPABASE_SERVICE_ROLE_KEY: boolean;
  GEMINI_API_KEY: boolean;
  SARVAM_API_KEY: boolean;
  META_ACCESS_TOKEN: boolean;
  META_AD_ACCOUNT_ID: boolean;
  WHATSAPP_CLOUD_TOKEN: boolean;
  WHATSAPP_PHONE_NUMBER_ID: boolean;
  WHATSAPP: boolean;
  GOOGLE_ADS: boolean;
};

/** Server-side booleans (trimmed). Never secret values. */
export function isConfigured(status: IntegrationStatus | null, key: keyof IntegrationStatus): boolean {
  return Boolean(status?.[key]);
}

export function useIntegrationStatus() {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/status", { cache: "no-store" });
      const json = await res.json();
      setStatus((json?.status ?? null) as IntegrationStatus | null);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { status, loading, refresh: load };
}
