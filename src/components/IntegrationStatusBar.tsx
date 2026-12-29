"use client";

import { Radio } from "lucide-react";
import { useIntegrationStatus, isConfigured } from "@/lib/useIntegrationStatus";

const items = [
  { key: "SUPABASE_SERVICE_ROLE_KEY", label: "Supabase" },
  { key: "GEMINI_API_KEY", label: "Gemini AI" },
  { key: "SARVAM_API_KEY", label: "Sarvam Voice" },
  { key: "META_ACCESS_TOKEN", label: "Meta Ads" },
  { key: "WHATSAPP", label: "WhatsApp" },
  { key: "GOOGLE_ADS", label: "Google Ads" },
] as const;

export function IntegrationStatusBar() {
  const { status, loading } = useIntegrationStatus();

  const integrations = items.map((item) => ({
    ...item,
    live: isConfigured(status, item.key),
  }));

  const liveCount = integrations.filter((i) => i.live).length;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 fade-in lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-2">
        <Radio size={14} className="text-slate-400" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Integrations</span>
        <span className="h-3 w-px bg-slate-200" />
        <span className="text-xs tabular-nums text-slate-500">
          {loading ? "…" : `${liveCount}/${integrations.length} live`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {integrations.map((integration) => (
          <span
            key={integration.label}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-medium transition-colors ${
              integration.live
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-50 text-slate-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${integration.live ? "bg-emerald-500 animate-pulse" : "bg-slate-300"}`}
            />
            {integration.label}
            <span className={integration.live ? "text-emerald-700" : "text-slate-400"}>
              {integration.live ? "Live" : "Demo"}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
