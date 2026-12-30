"use client";

import { useEffect, useState } from "react";
import { Search, Plus, Download, X, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Sidebar, MobileMenuToggle } from "@/components/Sidebar";
import { LeadsTable } from "@/components/LeadsTable";
import { IntegrationStatusBar } from "@/components/IntegrationStatusBar";
import { useDataMode } from "@/components/DataModeToggle";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import { LEAD_STATUSES } from "@/lib/utils";
import type { Lead } from "@/types";

export default function LeadsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showAddLead, setShowAddLead] = useState(false);
  const [newLead, setNewLead] = useState({
    name: "",
    phone: "",
    preferred_language: "English",
    buyer_type: "End-User",
    property_focus: "Inbound",
    budget_min_aed: "",
    budget_max_aed: "",
    source: "Manual",
  });
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { mode, refreshKey } = useDataMode();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    fetch(`/api/leads?t=${Date.now()}`, { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!cancelled) {
          if (!r.ok) {
            setLeads([]);
            setLoadError(
              body?.code === "SUPABASE_UNAVAILABLE"
                ? `Live data unavailable: ${body.error ?? "Supabase error"}`
                : body?.error ?? `Request failed (${r.status})`
            );
          } else {
            setLeads(body.leads ?? []);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLeads([]);
          setLoadError("Network error while loading leads.");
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

  const handleAddLead = async () => {
    if (!newLead.name.trim() || !newLead.phone.trim()) {
      setFeedback("Name and phone are required.");
      return;
    }
    setAdding(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newLead.name,
          phone: newLead.phone,
          preferred_language: newLead.preferred_language,
          buyer_type: newLead.buyer_type,
          property_focus: newLead.property_focus,
          budget_min_aed: Number(newLead.budget_min_aed) || 0,
          budget_max_aed: Number(newLead.budget_max_aed) || 0,
          source: newLead.source,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setLeads((prev) => [data.lead, ...prev]);
        setShowAddLead(false);
        setNewLead({
          name: "",
          phone: "",
          preferred_language: "English",
          buyer_type: "End-User",
          property_focus: "Inbound",
          budget_min_aed: "",
          budget_max_aed: "",
          source: "Manual",
        });
        setFeedback("Lead created.");
      } else {
        const data = await res.json().catch(() => ({}));
        setFeedback(data?.error ?? "Failed to create lead.");
      }
    } catch {
      setFeedback("Failed to create lead.");
    } finally {
      setAdding(false);
    }
  };

  const statuses = ["All", ...LEAD_STATUSES];

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.name.toLowerCase().includes(search.toLowerCase()) ||
      lead.phone.includes(search) ||
      lead.source.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "All" || lead.status === statusFilter;
    return matchesSearch && matchesStatus;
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
              <h1 className="text-2xl font-bold text-ink tracking-tight">Leads</h1>
              <p className="text-warm-slate text-sm mt-1">
                Manage and qualify your leads
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowAddLead(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal text-white font-medium hover:bg-teal-hover transition-colors text-sm"
              >
                <Plus size={16} /> Add Lead
              </button>
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-champagne-soft/60 border border-champagne/20 hover:border-champagne transition-colors text-sm font-medium text-ink"
              >
                <Download size={16} /> Export
              </button>
            </div>
          </div>

          {feedback && (
            <p className="mb-4 text-sm text-emerald-700 font-medium">{feedback}</p>
          )}

          <div className="space-y-4">
            <IntegrationStatusBar />
          </div>

          <div className="flex w-full items-center gap-3">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search leads by name, phone, or source..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm text-slate-700 placeholder-slate-400 outline-none transition-all focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#00D4FF]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter leads by status"
              className="h-11 rounded-lg border border-[#E2E8F0] bg-white px-3 pr-8 text-sm text-slate-700 outline-none transition-all focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#00D4FF]"
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s === "All" ? "All Statuses" : s}
                </option>
              ))}
            </select>
            {statusFilter !== "All" && (
              <button
                type="button"
                onClick={() => setStatusFilter("All")}
                className="h-11 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                Reset
              </button>
            )}
          </div>

          <div className="mt-6">
            {loading ? (
              <div className="glass-card p-8 flex items-center justify-center text-sm text-warm-slate">
                <Loader2 size={16} className="mr-2 animate-spin" /> Loading leads…
              </div>
            ) : loadError ? (
              <DataErrorBanner
                message={loadError}
                hint="Run supabase/schema.sql in your Supabase SQL Editor once (it creates the leads table and reloads the schema cache), then retry — or switch to Demo (Mock) to preview sample data."
              />
            ) : filteredLeads.length === 0 ? (
              <div className="glass-card p-8 text-center text-sm text-warm-slate">
                No records in Supabase yet — create one or run Sync Now.
              </div>
            ) : (
              <LeadsTable leads={filteredLeads} />
            )}
          </div>

          <div className="rounded-xl border border-champagne/20 bg-champagne-soft/60 p-5 text-center fade-in" style={{ animationDelay: "500ms" }}>
            <p className="text-warm-slate text-sm">
              Data mode: <span className="font-medium text-ink">{mode}</span>. Supabase:{" "}
              {supabase ? "configured" : "not configured"}. Knowledge Base, Meta, WhatsApp, Sarvam —
              demo mode when keys blank.
            </p>
          </div>

          {showAddLead && (
            <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={() => setShowAddLead(false)}>
              <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setShowAddLead(false)} />
              <div className="relative z-10 w-full max-w-md p-6 bg-white border border-champagne/20 rounded-2xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-ink">Add New Lead</h3>
                  <button onClick={() => setShowAddLead(false)} className="text-warm-slate hover:text-ink">
                    <X size={20} />
                  </button>
                </div>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-warm-slate mb-1">Name</p>
                    <input
                      value={newLead.name}
                      onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink focus:border-champagne outline-none"
                      placeholder="Lead name"
                    />
                  </div>
                  <div>
                    <p className="text-sm text-warm-slate mb-1">Phone</p>
                    <input
                      value={newLead.phone}
                      onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink focus:border-champagne outline-none"
                      placeholder="+971 5X XXX XXXX"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-sm text-warm-slate mb-1">Language</p>
                      <select
                        value={newLead.preferred_language}
                        onChange={(e) => setNewLead({ ...newLead, preferred_language: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink focus:border-champagne outline-none"
                      >
                        <option>English</option>
                        <option>Hindi</option>
                        <option>Kannada</option>
                        <option>Gujarati</option>
                        <option>Other</option>
                      </select>
                    </div>
                    <div>
                      <p className="text-sm text-warm-slate mb-1">Buyer Type</p>
                      <select
                        value={newLead.buyer_type}
                        onChange={(e) => setNewLead({ ...newLead, buyer_type: e.target.value as "Investor" | "End-User" })}
                        className="w-full p-2.5 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink focus:border-champagne outline-none"
                      >
                        <option>End-User</option>
                        <option>Investor</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-sm text-warm-slate mb-1">Min Budget (AED)</p>
                      <input
                        type="number"
                        value={newLead.budget_min_aed}
                        onChange={(e) => setNewLead({ ...newLead, budget_min_aed: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink focus:border-champagne outline-none"
                        placeholder="1500000"
                      />
                    </div>
                    <div>
                      <p className="text-sm text-warm-slate mb-1">Max Budget (AED)</p>
                      <input
                        type="number"
                        value={newLead.budget_max_aed}
                        onChange={(e) => setNewLead({ ...newLead, budget_max_aed: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink focus:border-champagne outline-none"
                        placeholder="3000000"
                      />
                    </div>
                  </div>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    onClick={() => setShowAddLead(false)}
                    className="px-4 py-2 rounded-xl border border-champagne/20 text-warm-slate hover:bg-champagne-soft/60 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddLead}
                    disabled={adding}
                    className="px-4 py-2 rounded-xl bg-teal text-white font-medium disabled:opacity-50 hover:bg-teal-hover transition-colors"
                  >
                    {adding ? "Creating..." : "Create Lead"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
