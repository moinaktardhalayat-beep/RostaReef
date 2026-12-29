"use client";

import { useState } from "react";
import { Sidebar, MobileMenuToggle } from "@/components/Sidebar";
import { AIAgentsHubTab } from "@/components/intelligence/AIAgentsHubTab";
import { useDataMode } from "@/components/DataModeToggle";

export default function AgentsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { mode } = useDataMode();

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
              AI Agents
            </h1>
            <p className="truncate text-xs text-warm-slate">
              Meta Ads Planner, WhatsApp &amp; Voice Screening, Live Message Lab
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
              mode === "live"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                : "border-amber-500/30 bg-amber-500/10 text-amber-600"
            }`}
          >
            {mode === "live" ? "Live" : "Demo Mode"}
          </span>
          </div>

          <div className="space-y-4">
            <AIAgentsHubTab />
          </div>
        </div>
      </main>
    </div>
  );
}