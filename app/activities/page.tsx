"use client";

import { useEffect, useState } from "react";
import { Search, Filter, Clock, MessageCircle, Phone, Video, Bot, Building, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Sidebar, MobileMenuToggle } from "@/components/Sidebar";
import { ActivitiesTimeline } from "@/components/ActivitiesTimeline";
import { IntegrationStatusBar } from "@/components/IntegrationStatusBar";
import { useDataMode } from "@/components/DataModeToggle";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import type { Activity } from "@/types";

const activityTypes = [
  { label: "All", value: "All" },
  { label: "WhatsApp", value: "WhatsApp Sent" },
  { label: "Call", value: "Call Made" },
  { label: "Meeting", value: "Meeting Set" },
  { label: "Voice AI", value: "Voice AI Screened" },
  { label: "Site Visit", value: "Site Visit" },
  { label: "Follow-up", value: "Follow-up Scheduled" },
];

const TYPE_ICONS: Record<string, any> = {
  "WhatsApp Sent": MessageCircle,
  "Call Made": Phone,
  "Meeting Set": Video,
  "Voice AI Screened": Bot,
  "Site Visit": Building,
  "Follow-up Scheduled": Clock,
};

export default function ActivitiesPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { mode, refreshKey } = useDataMode();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    fetch(`/api/activities?t=${Date.now()}`, { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!cancelled) {
          if (!r.ok) {
            setActivities([]);
            setLoadError(
              body?.code === "SUPABASE_UNAVAILABLE"
                ? `Live data unavailable: ${body.error ?? "Supabase error"}`
                : body?.error ?? `Request failed (${r.status})`
            );
          } else {
            setActivities(body.activities ?? []);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActivities([]);
          setLoadError("Network error while loading activities.");
        }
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
  }, [mode, refreshKey]);

  const filtered = activities.filter((a) => {
    const matchesSearch =
      a.notes?.toLowerCase().includes(search.toLowerCase()) === true ||
      a.outcome?.toLowerCase().includes(search.toLowerCase()) === true;
    const matchesType = typeFilter === "All" || a.activity_type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="flex w-full items-start min-h-[calc(100vh-52px)]">
      <Sidebar isOpen={sidebarOpen} />
      <main>
        <div className="mb-3 px-5 pt-4 md:hidden sm:px-6">
          <MobileMenuToggle isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
        </div>

        <div className="px-5 py-4 sm:px-6 md:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 fade-in">
            <div>
              <h1 className="text-2xl font-bold text-ink tracking-tight">Activities</h1>
              <p className="text-warm-slate text-sm mt-1">
                Lead interactions, calls, messages, and AI screening events
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1.5 rounded-full bg-champagne-soft/60 border border-champagne/20 text-[11px] font-medium text-warm-slate">
                {loading ? "Loading…" : `${filtered.length} activities`}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <IntegrationStatusBar />
          </div>

          <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex-1 relative">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-warm-slate" />
              <input
                type="text"
                placeholder="Search activities..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink placeholder-warm-slate/70 focus:border-champagne focus:ring-1 focus:ring-champagne outline-none transition-all"
              />
            </div>
            <div className="flex gap-2">
              {activityTypes.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTypeFilter(t.value)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                    typeFilter === t.value
                      ? "bg-teal-soft/70 border-champagne/40 text-teal"
                      : "bg-champagne-soft/60 border-champagne/20 text-warm-slate hover:text-ink hover:border-champagne/40"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            {loading ? (
              <div className="glass-card p-8 flex items-center justify-center text-sm text-warm-slate">
                <Loader2 size={16} className="mr-2 animate-spin" /> Loading activities…
              </div>
            ) : loadError ? (
              <DataErrorBanner
                message={loadError}
                hint="Run supabase/schema.sql in your Supabase SQL Editor once, then retry — or switch to Demo (Mock) to preview sample data."
              />
            ) : filtered.length === 0 ? (
              <div className="glass-card p-8 text-center text-sm text-warm-slate">
                No activity records in Supabase yet — log one, or switch to Demo (Mock) to preview.
              </div>
            ) : (
              <ActivitiesTimeline activities={filtered} />
            )}
          </div>

          <div className="rounded-xl border border-champagne/20 bg-champagne-soft/60 p-5 text-center fade-in" style={{ animationDelay: "500ms" }}>
            <p className="text-warm-slate text-sm">
              Supabase: {supabase ? "connected" : "not configured"}. Gemini AI,
              Meta Ads, WhatsApp, Sarvam Voice, Google Ads — demo mode when keys blank.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
