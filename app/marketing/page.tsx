"use client";

import { useState } from "react";
import { Sidebar, MobileMenuToggle } from "@/components/Sidebar";
import { AdPerformanceTab } from "@/components/marketing/AdPerformanceTab";
import { SocialAnalyticsTab } from "@/components/marketing/SocialAnalyticsTab";
import { HighIntentCommentsTab } from "@/components/marketing/HighIntentCommentsTab";
import { useDataMode } from "@/components/DataModeToggle";

export default function MarketingPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("ad-performance");
  const { mode } = useDataMode();

  const tabs = [
    { id: "ad-performance", label: "Ad Performance" },
    { id: "social-analytics", label: "Social Analytics" },
    { id: "high-intent-queue", label: "High-Intent Comments" },
  ];

  return (
    <div className="flex w-full items-start min-h-[calc(100vh-52px)]">
      <Sidebar isOpen={sidebarOpen} />
      <main>
        <div className="mb-3 px-5 pt-4 md:hidden sm:px-6">
          <MobileMenuToggle isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
        </div>

        <div className="px-5 py-4 sm:px-6 md:px-8">
          <div className="mb-6 flex items-center justify-between fade-in">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">Marketing Intelligence</h1>
              <p className="mt-1 text-sm text-warm-slate">Ads & Social Intelligence</p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                  mode === "live"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-amber-300 bg-amber-50 text-amber-800"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${mode === "live" ? "animate-pulse bg-emerald-500" : "bg-amber-500"}`} />
                {mode === "live" ? "Live" : "Demo Mode"}
              </span>
            </div>
          </div>

          <div className="flex gap-1 overflow-x-auto rounded-xl border border-champagne/20 bg-champagne-soft/60 p-1" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                tabIndex={0}
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-teal text-white shadow-[0_1px_2px_rgba(24,24,27,0.12)]"
                    : "text-warm-slate hover:bg-white hover:text-ink"
                }`}
                role="tab"
                aria-selected={activeTab === tab.id}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {activeTab === "ad-performance" && <AdPerformanceTab />}
            {activeTab === "social-analytics" && <SocialAnalyticsTab />}
            {activeTab === "high-intent-queue" && <HighIntentCommentsTab />}
          </div>
        </div>
      </main>
    </div>
  );
}
