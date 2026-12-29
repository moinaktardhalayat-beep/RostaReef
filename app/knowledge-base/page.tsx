"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  X,
  Loader2,
  Pencil,
  Trash2,
  BookOpen,
  Power,
} from "lucide-react";
import { Sidebar, MobileMenuToggle } from "@/components/Sidebar";
import { useDataMode } from "@/components/DataModeToggle";
import { DataErrorBanner } from "@/components/DataErrorBanner";
import { IntegrationStatusBar } from "@/components/IntegrationStatusBar";
import type {
  KnowledgeBaseItem,
  KnowledgeBaseCategory,
  BillingType,
} from "@/types";

const CATEGORIES: { value: KnowledgeBaseCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pricing", label: "Pricing" },
  { value: "service", label: "Service" },
  { value: "faq", label: "FAQ" },
  { value: "case_study", label: "Case Study" },
  { value: "quote_rule", label: "Quote Rule" },
];

const CATEGORY_LABEL: Record<KnowledgeBaseCategory, string> = {
  pricing: "Pricing",
  service: "Service",
  faq: "FAQ",
  case_study: "Case Study",
  quote_rule: "Quote Rule",
};

const BILLING_LABEL: Record<BillingType, string> = {
  one_time: "One-time",
  monthly: "Monthly",
  usage: "Usage",
  variable: "Variable",
  custom: "Custom",
};

type FormState = {
  category: KnowledgeBaseCategory;
  title: string;
  content: string;
  price_aed: string;
  billing_type: BillingType | "";
  typical_market_aed: string;
  is_active: boolean;
  sort_order: string;
};

const EMPTY_FORM: FormState = {
  category: "pricing",
  title: "",
  content: "",
  price_aed: "",
  billing_type: "",
  typical_market_aed: "",
  is_active: true,
  sort_order: "0",
};

function itemToForm(item: KnowledgeBaseItem): FormState {
  return {
    category: item.category,
    title: item.title,
    content: item.content,
    price_aed: item.price_aed === null || item.price_aed === undefined ? "" : String(item.price_aed),
    billing_type: item.billing_type ?? "",
    typical_market_aed: item.typical_market_aed ?? "",
    is_active: item.is_active,
    sort_order: String(item.sort_order ?? 0),
  };
}

function formToPayload(form: FormState) {
  const priceRaw = form.price_aed.trim();
  const price = priceRaw === "" ? null : Number(priceRaw);
  return {
    category: form.category,
    title: form.title.trim(),
    content: form.content.trim(),
    price_aed: price !== null && Number.isFinite(price) ? price : null,
    billing_type: form.billing_type === "" ? null : form.billing_type,
    typical_market_aed: form.typical_market_aed.trim() === "" ? null : form.typical_market_aed.trim(),
    is_active: form.is_active,
    sort_order: Number(form.sort_order) || 0,
  };
}

function formatPrice(value: number | null) {
  if (value === null || value === undefined) return "—";
  return `AED ${value.toLocaleString("en-US")}`;
}

export default function KnowledgeBasePage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [items, setItems] = useState<KnowledgeBaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<KnowledgeBaseCategory | "all">("all");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { mode, refreshKey } = useDataMode();

  const loadItems = async (signal?: AbortSignal) => {
    const res = await fetch(`/api/knowledge-base?t=${Date.now()}`, {
      cache: "no-store",
      signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message =
        body?.code === "SUPABASE_UNAVAILABLE"
          ? `Live data unavailable: ${body.error ?? "Supabase error"}`
          : body?.error ?? `Request failed (${res.status})`;
      throw new Error(message);
    }
    return (body.items ?? []) as KnowledgeBaseItem[];
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    loadItems(controller.signal)
      .then((next) => {
        if (!cancelled) setItems(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setItems([]);
          setLoadError(
            err instanceof Error && err.name === "AbortError"
              ? "Request timed out while loading the Knowledge Base."
              : err instanceof Error
                ? err.message
                : "Network error while loading the Knowledge Base."
          );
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .filter((item) => categoryFilter === "all" || item.category === categoryFilter)
      .filter(
        (item) =>
          q === "" ||
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          (item.typical_market_aed ?? "").toLowerCase().includes(q)
      )
      .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));
  }, [items, search, categoryFilter]);

  const activeCount = items.filter((i) => i.is_active).length;

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, sort_order: String(items.length + 1) });
    setFeedback(null);
    setModalOpen(true);
  };

  const openEdit = (item: KnowledgeBaseItem) => {
    setEditingId(item.id);
    setForm(itemToForm(item));
    setFeedback(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (form.title.trim().length < 2 || form.content.trim() === "") {
      setFeedback("Title and content are required.");
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(
        editingId ? `/api/knowledge-base/${encodeURIComponent(editingId)}` : "/api/knowledge-base",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formToPayload(form)),
        }
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
      const saved = body.item as KnowledgeBaseItem;
      setItems((prev) =>
        editingId ? prev.map((it) => (it.id === editingId ? saved : it)) : [...prev, saved]
      );
      setModalOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setFeedback(editingId ? "Knowledge base item updated." : "Knowledge base item created.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to save the item.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: KnowledgeBaseItem) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/knowledge-base/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
      const saved = body.item as KnowledgeBaseItem;
      setItems((prev) => prev.map((it) => (it.id === item.id ? saved : it)));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: KnowledgeBaseItem) => {
    if (typeof window !== "undefined" && !window.confirm(`Delete "${item.title}"?`)) return;
    setBusyId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/knowledge-base/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setFeedback("Knowledge base item deleted.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to delete the item.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex w-full items-start min-h-[calc(100vh-52px)]">
      <Sidebar isOpen={sidebarOpen} />
      <main className="min-w-0 flex-1">
        <div className="mb-3 px-5 pt-4 md:hidden sm:px-6">
          <MobileMenuToggle isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
        </div>

        <div className="px-5 py-4 sm:px-6 md:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 fade-in">
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
                <BookOpen size={22} className="text-cyan-600" />
                Knowledge Base
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Pricing, services, FAQ, case studies, and quote rules for RostaReef.AI agents
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-slate-200/20 bg-slate-100/60 px-3 py-1.5 text-[11px] font-medium text-slate-500">
                {loading ? "Loading…" : `${activeCount}/${items.length} active`}
              </span>
              <button
                onClick={openCreate}
                className="flex items-center gap-1.5 rounded-xl bg-teal px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-teal-hover"
              >
                <Plus size={14} /> Add Item
              </button>
            </div>
          </div>

          {feedback && <p className="mb-3 text-sm font-medium text-teal">{feedback}</p>}

          <div className="space-y-3">
            <IntegrationStatusBar />

            <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search title, content, or market benchmark..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200/20 bg-slate-100/60 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-warm-slate/70 outline-none transition-all focus:border-slate-200 focus:ring-1 focus:ring-champagne"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setCategoryFilter(c.value)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      categoryFilter === c.value
                        ? "border-teal bg-teal text-white"
                        : "border-slate-200/20 bg-slate-100/60 text-slate-500 hover:border-slate-200/50 hover:text-slate-900"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4">
            {loading ? (
              <div className="glass-card flex items-center justify-center p-8 text-sm text-slate-500">
                <Loader2 size={16} className="mr-2 animate-spin" /> Loading Knowledge Base…
              </div>
            ) : loadError ? (
              <DataErrorBanner
                message={loadError}
                hint="Run supabase/knowledge_base.sql in your Supabase SQL Editor once (it creates the knowledge_base table, seeds pricing rows, and reloads the schema cache), then retry — or switch to Demo (Mock) to preview sample data."
              />
            ) : filtered.length === 0 ? (
              <div className="glass-card p-8 text-center text-sm text-slate-500">
                No knowledge base items match your filters. Add an item to get started.
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-xl border border-[#DFE6EE] bg-white/95 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_30px_-18px_rgba(15,23,42,0.18)]">
                <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DFE6EE] bg-[#F4F7FA] text-[10px] uppercase tracking-wider text-slate-500">
                      <th className="px-3 py-2 font-semibold">Item</th>
                      <th className="px-3 py-2 font-semibold">Category</th>
                      <th className="px-3 py-2 font-semibold">Price</th>
                      <th className="px-3 py-2 font-semibold">Billing</th>
                      <th className="px-3 py-2 font-semibold">Typical market</th>
                      <th className="px-3 py-2 font-semibold">Active</th>
                      <th className="px-3 py-2 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item) => (
                      <tr
                        key={item.id}
                        className={`border-b border-[#EEF2F6] align-top transition-colors last:border-b-0 hover:bg-[#F7FAFC] ${
                          item.is_active ? "" : "opacity-60"
                        }`}
                      >
                        <td className="max-w-[340px] px-3 py-2.5">
                          <p className="font-medium text-slate-900">{item.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-slate-500">
                            {item.content}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="inline-flex rounded-full border border-slate-200/30 bg-slate-100/70 px-2 py-0.5 text-[10px] font-medium text-[#0E6178]">
                            {CATEGORY_LABEL[item.category] ?? item.category}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[13px] font-semibold tabular-nums text-slate-900">
                          {formatPrice(item.price_aed)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-slate-500">
                          {item.billing_type ? BILLING_LABEL[item.billing_type] ?? item.billing_type : "—"}
                        </td>
                        <td className="max-w-[220px] px-3 py-2.5 text-[12px] text-slate-500">
                          {item.typical_market_aed ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(item)}
                            disabled={busyId === item.id}
                            aria-pressed={item.is_active}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide transition-colors disabled:opacity-50 ${
                              item.is_active
                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                : "border-slate-300 bg-slate-100 text-slate-500"
                            }`}
                            title={item.is_active ? "Click to deactivate" : "Click to activate"}
                          >
                            <Power size={10} />
                            {item.is_active ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="rounded-lg border border-slate-200/25 p-1.5 text-slate-500 transition-colors hover:border-slate-200/60 hover:text-slate-900"
                              aria-label={`Edit ${item.title}`}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              disabled={busyId === item.id}
                              className="rounded-lg border border-rose-200 p-1.5 text-rose-500 transition-colors hover:border-rose-400 hover:bg-rose-50 disabled:opacity-50"
                              aria-label={`Delete ${item.title}`}
                            >
                              {busyId === item.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Trash2 size={14} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-slate-200/20 bg-slate-100/60 p-3 text-center fade-in">
            <p className="text-xs text-slate-500">
              Data mode: <span className="font-medium text-slate-900">{mode === "live" ? "Live (Supabase)" : "Demo (Mock)"}</span>.
              Live mode reads and writes the Supabase <span className="font-medium text-slate-900">knowledge_base</span> table — no mock fallback.
            </p>
          </div>
        </div>

        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => setModalOpen(false)}
          >
            <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
            <div
              className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200/20 bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">
                  {editingId ? "Edit Knowledge Base Item" : "Add Knowledge Base Item"}
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="text-slate-500 hover:text-slate-900"
                  aria-label="Close modal"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Category
                    </span>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value as KnowledgeBaseCategory })
                      }
                      className="w-full rounded-xl border border-slate-200/20 bg-slate-100/50 p-2.5 text-sm text-slate-900 outline-none focus:border-slate-200"
                    >
                      {CATEGORIES.filter((c) => c.value !== "all").map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Sort order
                    </span>
                    <input
                      type="number"
                      value={form.sort_order}
                      onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                      className="w-full rounded-xl border border-slate-200/20 bg-slate-100/50 p-2.5 text-sm tabular-nums text-slate-900 outline-none focus:border-slate-200"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Title
                  </span>
                  <input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-200/20 bg-slate-100/50 p-2.5 text-sm text-slate-900 outline-none focus:border-slate-200"
                    placeholder="e.g. Platform Setup"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Content
                  </span>
                  <textarea
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    rows={3}
                    className="w-full resize-y rounded-xl border border-slate-200/20 bg-slate-100/50 p-2.5 text-sm text-slate-900 outline-none focus:border-slate-200"
                    placeholder="Describe this item for the AI agents and sales team."
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Price (AED)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={form.price_aed}
                      onChange={(e) => setForm({ ...form, price_aed: e.target.value })}
                      className="w-full rounded-xl border border-slate-200/20 bg-slate-100/50 p-2.5 text-sm tabular-nums text-slate-900 outline-none focus:border-slate-200"
                      placeholder="Leave blank if variable/custom"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Billing type
                    </span>
                    <select
                      value={form.billing_type}
                      onChange={(e) =>
                        setForm({ ...form, billing_type: e.target.value as BillingType | "" })
                      }
                      className="w-full rounded-xl border border-slate-200/20 bg-slate-100/50 p-2.5 text-sm text-slate-900 outline-none focus:border-slate-200"
                    >
                      <option value="">None</option>
                      <option value="one_time">One-time</option>
                      <option value="monthly">Monthly</option>
                      <option value="usage">Usage</option>
                      <option value="variable">Variable</option>
                      <option value="custom">Custom</option>
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Typical market (optional)
                  </span>
                  <input
                    value={form.typical_market_aed}
                    onChange={(e) => setForm({ ...form, typical_market_aed: e.target.value })}
                    className="w-full rounded-xl border border-slate-200/20 bg-slate-100/50 p-2.5 text-sm text-slate-900 outline-none focus:border-slate-200"
                    placeholder="e.g. typical market: 12,000 AED"
                  />
                </label>

                <label className="flex items-center gap-2 text-sm text-slate-900">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-200/40 accent-teal"
                  />
                  Active (used by agents and quotes)
                </label>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200/20 px-4 py-2 text-sm text-slate-500 transition-colors hover:bg-slate-100/60"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:opacity-50"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {editingId ? "Save Changes" : "Create Item"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
