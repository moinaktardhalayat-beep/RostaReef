"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { WeeklyActivityAnalytics } from "@/components/dashboard/WeeklyActivityAnalytics";
import { LogActivityModal } from "@/components/dashboard/LogActivityModal";
import { KPIStats } from "@/components/KPIStats";
import { CrmOverviewSnapshot } from "@/components/dashboard/CrmOverviewSnapshot";
import { IntegrationStatusBar } from "@/components/IntegrationStatusBar";
import { Sidebar, MobileMenuToggle } from "@/components/Sidebar";
import type { ActivityType } from "@/types";

export default function Dashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logActivityOpen, setLogActivityOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleLogActivity = async (
    leadId: string,
    activityType: ActivityType,
    notes: string
  ) => {
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead_id: leadId, activity_type: activityType, notes }),
      });
      if (res.ok) {
        setFeedback("Activity logged and lead flags updated.");
      } else {
        const data = await res.json().catch(() => ({}));
        setFeedback(data?.error ?? "Failed to log activity.");
      }
    } catch {
      setFeedback("Failed to log activity.");
    }
  };

  return (
    <div className="flex w-full items-start min-h-[calc(100vh-52px)]">
      <Sidebar isOpen={sidebarOpen} />
      <main>
        <div className="mb-3 px-5 pt-4 md:hidden sm:px-6">
          <MobileMenuToggle isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
        </div>
        <div className="px-5 py-4 sm:px-6 md:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 className="font-display text-2xl font-semibold leading-tight text-ink tracking-tight">
              Dashboard
            </h1>
            <p className="truncate text-xs text-slate-500">Today's CRM dashboard</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-500">
              {supabase ? "Supabase Live" : "Demo Mode"}
            </span>
            <button
              type="button"
              onClick={() => setLogActivityOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800"
            >
              <Plus size={14} /> Log Activity
            </button>
          </div>
        </div>

        {feedback && <p className="pb-3 text-sm font-medium text-blue-600">{feedback}</p>}

        <div className="space-y-4">
          <KPIStats />

          <div className="w-full">
            <WeeklyActivityAnalytics />
          </div>

          <CrmOverviewSnapshot />

          <IntegrationStatusBar />
        </div>
        </div>

        <LogActivityModal
          open={logActivityOpen}
          onClose={() => setLogActivityOpen(false)}
          onSubmit={handleLogActivity}
        />
      </main>
    </div>
  );
}
