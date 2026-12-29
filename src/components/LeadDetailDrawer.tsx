"use client";

import { useEffect, useState } from "react";
import { X, Calendar, MessageCircle } from "lucide-react";
import { Lead } from "@/types";
import { LEAD_STATUSES, formatMoney } from "@/lib/utils";

const STATUS_PILL: Record<string, string> = {
  New: "border-champagne/20 bg-champagne-soft/60 text-ink",
  Contacted: "border-amber-300 bg-amber-50 text-amber-900",
  Qualified: "border-teal/30 bg-teal-soft text-teal",
  "Viewing Booked": "border-emerald-300 bg-emerald-50 text-emerald-800",
  Negotiation: "border-rose-300 bg-rose-50 text-rose-800",
  "Closed Won": "border-emerald-300 bg-emerald-50 text-emerald-800",
  "Closed Lost": "border-warm-slate/30 bg-warm-slate/10 text-warm-slate",
  "Call Made": "border-amber-300 bg-amber-50 text-amber-900",
  "Meeting Set": "border-emerald-300 bg-emerald-50 text-emerald-800",
  "Follow-up Required": "border-amber-300 bg-amber-50 text-amber-900",
  Hot: "border-rose-300 bg-rose-50 text-rose-800",
  Closed: "border-emerald-300 bg-emerald-50 text-emerald-800",
  Lost: "border-warm-slate/30 bg-warm-slate/10 text-warm-slate",
};

function hasRealContact(lead: Lead): boolean {
  return Boolean(lead.phone && lead.phone !== "+0000000000");
}

function formatBudget(min: number | null | undefined, max: number | null | undefined): string {
  if (typeof max === "number" && max > 0) return formatMoney(max);
  if (typeof min === "number" && min > 0) return formatMoney(min);
  return "—";
}

export function LeadDetailDrawer({
  open,
  lead,
  onClose,
  onUpdated,
}: {
  open: boolean;
  lead: Lead | null;
  onClose: () => void;
  onUpdated?: (lead: Lead) => void;
}) {
  const [localLead, setLocalLead] = useState<Lead | null>(lead);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [activityType, setActivityType] = useState<string>("Note");
  const [activityNote, setActivityNote] = useState("");
  const [activitySaving, setActivitySaving] = useState(false);
  const [activityFeedback, setActivityFeedback] = useState<string | null>(null);
  const [activities, setActivities] = useState<Array<{ id: string; activity_type: string; notes?: string | null; occurred_at: string }>>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);

  const [status, setStatus] = useState<string>(lead?.status ?? "New");
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSavedAt, setStatusSavedAt] = useState<string | null>(null);

  const [draft, setDraft] = useState({
    name: lead?.name ?? "",
    phone: lead?.phone ?? "",
    email: lead?.email ?? "",
    budget_min_aed: lead?.budget_min_aed ?? 0,
    budget_max_aed: lead?.budget_max_aed ?? 0,
    preferred_areas: (lead?.preferred_areas ?? []) as string[],
    notes: lead?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    setLocalLead(lead);
  }, [lead]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    setFeedback(null);
    setActivityFeedback(null);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!lead) return;
    setStatus(lead.status ?? "New");
    setStatusError(null);
    setStatusSavedAt(null);
    setDraft({
      name: lead.name ?? "",
      phone: lead.phone ?? "",
      email: lead.email ?? "",
      budget_min_aed: lead.budget_min_aed ?? 0,
      budget_max_aed: lead.budget_max_aed ?? 0,
      preferred_areas: (lead.preferred_areas ?? []) as string[],
      notes: lead.notes ?? "",
    });
    setSaveError(null);
    setSaveSuccess(null);
  }, [lead?.id, open]);

  useEffect(() => {
    if (!open || !lead) return;
    let cancelled = false;
    setActivitiesLoading(true);
    fetch(`/api/leads/${lead.id}/activities`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Activity load failed (${res.status})`);
        const json = (await res.json()) as { activities?: typeof activities };
        if (!cancelled) setActivities(json.activities ?? []);
      })
      .catch(() => {
        if (!cancelled) setActivities([]);
      })
      .finally(() => {
        if (!cancelled) setActivitiesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, lead?.id]);

  const logWhatsApp = async () => {
    if (!localLead) return;
    setBusy(true);
    setFeedback(null);
    try {
      await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: localLead.id,
          activity_type: "WhatsApp Sent",
          outcome: "Draft copied",
          notes: `Follow-up message drafted for ${localLead.name}.`,
        }),
      });
      await navigator.clipboard.writeText(
        `Hi ${localLead.name.split(" ")[0]}, thank you for your interest! I'd love to share more options matching your budget. When works for a call?`
      );
      setFeedback("WhatsApp follow-up copied + activity logged.");
    } catch {
      setFeedback("Failed to log activity.");
    } finally {
      setBusy(false);
    }
  };

  const scheduleViewing = async () => {
    if (!localLead) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/leads/${localLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meeting_set: true,
          status: "Meeting Set",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setLocalLead(data.lead);
        onUpdated?.(data.lead);
        setStatus(data.lead.status ?? "Meeting Set");
        setFeedback("Viewing scheduled — lead status updated to Meeting Set.");
      } else {
        setFeedback("Failed to schedule viewing.");
      }
    } catch {
      setFeedback("Failed to schedule viewing.");
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (next: string) => {
    if (!localLead) return;
    const previous = status;
    setStatus(next);
    setStatusError(null);
    setStatusSavedAt(null);
    setStatusSaving(true);
    try {
      const res = await fetch(`/api/leads/${localLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = (await res.json().catch(() => ({}))) as { lead?: Lead; error?: string };
      if (!res.ok || !json.lead) {
        setStatus(previous);
        setStatusError(json?.error ?? `Status update failed (${res.status})`);
        return;
      }
      setLocalLead(json.lead);
      setStatus(json.lead.status ?? next);
      setStatusSavedAt(new Date().toISOString());
      onUpdated?.(json.lead);
    } catch {
      setStatus(previous);
      setStatusError("Status update failed (network error).");
    } finally {
      setStatusSaving(false);
    }
  };

  const saveChanges = async () => {
    if (!localLead) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const res = await fetch(`/api/leads/${localLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          phone: draft.phone,
          email: draft.email.trim() || null,
          budget_min_aed: draft.budget_min_aed,
          budget_max_aed: draft.budget_max_aed,
          preferred_areas: draft.preferred_areas,
          notes: draft.notes,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { lead?: Lead; error?: string };
      if (!res.ok || !json.lead) {
        setSaveError(json?.error ?? `Save failed (${res.status})`);
        return;
      }
      setLocalLead(json.lead);
      setSaveSuccess("Changes saved.");
      onUpdated?.(json.lead);
    } catch {
      setSaveError("Save failed (network error).");
    } finally {
      setSaving(false);
    }
  };

  const logActivity = async () => {
    if (!localLead || !activityNote.trim()) {
      setActivityFeedback("Please add a note before logging.");
      return;
    }
    setActivitySaving(true);
    setActivityFeedback(null);
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: localLead.id,
          activity_type: activityType,
          notes: activityNote.trim(),
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setActivityFeedback(json?.error ?? "Failed to log activity.");
        return;
      }
      setActivityNote("");
      setActivityFeedback("Activity logged.");
      const refreshed = await fetch(`/api/leads/${localLead.id}/activities`, { cache: "no-store" }).catch(() => null);
      if (refreshed?.ok) {
        const json = (await refreshed.json()) as { activities?: typeof activities };
        setActivities(json.activities ?? []);
      } else {
        setActivities((prev) => [
          ...prev,
          {
            id: `local-${Date.now()}`,
            activity_type: activityType,
            notes: activityNote.trim(),
            occurred_at: new Date().toISOString(),
          },
        ]);
      }
    } catch {
      setActivityFeedback("Failed to log activity.");
    } finally {
      setActivitySaving(false);
    }
  };

  if (!open || !lead) return null;
  const current = localLead ?? lead;

  return (
    <div className="fixed inset-0 z-[100]" onClick={onClose}>
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" aria-hidden="true" />
      <div
        className="absolute inset-y-0 right-0 flex h-full w-full max-w-lg flex-col border-l border-champagne/20 bg-ivory/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-champagne/20 px-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-warm-slate/80">Lead Detail</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lead details"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink hover:bg-champagne-soft/60 focus:outline-none focus:ring-2 focus:ring-teal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-champagne-soft/60 text-lg font-bold text-ink">
                {current.name.charAt(0)}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold text-ink">{current.name}</h2>
                <p className="text-sm text-warm-slate/80">{hasRealContact(current) ? current.phone : "Messenger only"}</p>
              </div>
            </div>

            <div className="flex min-w-[220px] flex-col items-end gap-1">
              <label className="text-[10px] font-medium uppercase tracking-wider text-warm-slate/80" htmlFor={`drawer-status-${current.id}`}>
                Status
              </label>
              <select
                id={`drawer-status-${current.id}`}
                value={status}
                disabled={statusSaving}
                onChange={(e) => void updateStatus(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-teal disabled:opacity-60 ${STATUS_PILL[current.status] ?? STATUS_PILL.New}`}
              >
                {LEAD_STATUSES.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
              {statusError && <span className="text-[11px] text-rose-600">{statusError}</span>}
              {statusSavedAt && <span className="text-[11px] text-emerald">Status updated</span>}
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-2xl border border-champagne/20 bg-champagne-soft/60 p-4">
              <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-warm-slate/80">Profile</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] text-warm-slate/80" htmlFor={`drawer-name-${current.id}`}>Name</label>
                  <input
                    id={`drawer-name-${current.id}`}
                    value={draft.name}
                    onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-teal"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-warm-slate/80" htmlFor={`drawer-phone-${current.id}`}>Phone</label>
                  <input
                    id={`drawer-phone-${current.id}`}
                    value={draft.phone}
                    onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-teal"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-warm-slate/80" htmlFor={`drawer-email-${current.id}`}>Email</label>
                  <input
                    id={`drawer-email-${current.id}`}
                    value={draft.email}
                    onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-teal"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-warm-slate/80" htmlFor={`drawer-min-${current.id}`}>Min Budget</label>
                    <input
                      id={`drawer-min-${current.id}`}
                      type="number"
                      min={0}
                      value={draft.budget_min_aed || ""}
                      onChange={(e) => setDraft((prev) => ({ ...prev, budget_min_aed: Number(e.target.value) }))}
                      className="mt-1 w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm tabular-nums text-ink outline-none focus:border-teal"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-warm-slate/80" htmlFor={`drawer-max-${current.id}`}>Max Budget</label>
                    <input
                      id={`drawer-max-${current.id}`}
                      type="number"
                      min={0}
                      value={draft.budget_max_aed || ""}
                      onChange={(e) => setDraft((prev) => ({ ...prev, budget_max_aed: Number(e.target.value) }))}
                      className="mt-1 w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm tabular-nums text-ink outline-none focus:border-teal"
                    />
                  </div>
                </div>
              </div>
              <div className="mt-4 border-t border-champagne/20 pt-4">
                <label className="text-[10px] text-warm-slate/80" htmlFor={`drawer-areas-${current.id}`}>Preferred Areas</label>
                <input
                  id={`drawer-areas-${current.id}`}
                  value={draft.preferred_areas.join(", ")}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      preferred_areas: e.target.value
                        .split(",")
                        .map((area) => area.trim())
                        .filter(Boolean),
                    }))
                  }
                  placeholder="Comma-separated areas"
                  className="mt-1 w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-teal"
                />
              </div>
              <div className="mt-4">
                <label className="text-[10px] text-warm-slate/80" htmlFor={`drawer-notes-${current.id}`}>Notes</label>
                <textarea
                  id={`drawer-notes-${current.id}`}
                  value={draft.notes}
                  onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={3}
                  className="mt-1 w-full resize-y rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm leading-relaxed text-ink outline-none focus:border-teal"
                />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={saveChanges}
                  disabled={saving}
                  className="rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save Changes"}
                </button>
                {saveError && <span className="text-[11px] text-rose-600">{saveError}</span>}
                {saveSuccess && <span className="text-[11px] text-emerald">{saveSuccess}</span>}
              </div>
            </div>

            <div className="rounded-2xl border border-champagne/20 bg-champagne-soft/60 p-4">
              <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-warm-slate/80">Budget & Timeline</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-warm-slate/80">Max Budget</span>
                  <span className="font-mono text-lg tabular-nums text-ink">{formatBudget(current.budget_min_aed, current.budget_max_aed)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-warm-slate/80">Min Budget</span>
                  <span className="font-mono text-lg tabular-nums text-ink">
                    {typeof current.budget_min_aed === "number" && current.budget_min_aed > 0
                      ? formatMoney(current.budget_min_aed)
                      : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-warm-slate/80">Property Focus</span>
                  <span className="text-sm text-ink">{current.property_focus}</span>
                </div>
                {current.next_followup_at && (
                  <div className="flex justify-between">
                    <span className="text-sm text-warm-slate/80">Next Follow-up</span>
                    <span className="text-sm text-ink">{new Date(current.next_followup_at).toLocaleDateString("en-GB")}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-champagne/20 bg-champagne-soft/60 p-4">
              <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-warm-slate/80">AI Summary</h3>
              <p className="text-sm leading-relaxed text-ink">
                {current.score_reason || "No AI summary available for this lead."}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                <span className="text-xs font-medium text-ink">{current.status}</span>
                <span className="mx-2 h-2 w-px bg-champagne/20" />
                <span className="text-xs font-medium text-champagne">Score: {current.lead_score}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-champagne/20 bg-champagne-soft/60 p-4">
              <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-warm-slate/80">
                Log Activity / Comment
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  aria-label="Activity type"
                  className="w-full rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-teal"
                >
                  {["Note", "Call", "WhatsApp", "Meeting", "Follow-up"].map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
                <input
                  value={activityNote}
                  onChange={(e) => setActivityNote(e.target.value)}
                  placeholder="Note or message…"
                  aria-label="Activity note"
                  className="min-w-0 rounded-xl border border-champagne/20 bg-ivory/95 px-3 py-2 text-sm text-ink outline-none focus:border-teal"
                />
              </div>
              <button
                onClick={logActivity}
                disabled={activitySaving}
                className="mt-2 w-full rounded-xl bg-teal px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-hover disabled:opacity-60"
              >
                {activitySaving ? "Logging…" : "Log Activity"}
              </button>
              {activityFeedback && (
                <p className={`mt-2 text-[11px] font-medium ${activityFeedback.startsWith("Failed") || activityFeedback.startsWith("Please") ? "text-rose-600" : "text-emerald"}`}>
                  {activityFeedback}
                </p>
              )}
              {activitiesLoading && <p className="mt-2 text-[11px] text-warm-slate/80">Loading activity timeline…</p>}
              {!activitiesLoading && activities.length > 0 && (
                <ul className="mt-3 space-y-2 border-t border-champagne/20 pt-3">
                  {activities.slice(0, 5).map((activity) => (
                    <li key={activity.id} className="text-[11px] leading-relaxed text-ink">
                      <span className="font-medium">{activity.activity_type}</span>{" "}
                      <span className="text-warm-slate/80">
                        • {new Date(activity.occurred_at).toLocaleDateString("en-GB")}
                      </span>
                      {activity.notes && <p className="mt-0.5 text-warm-slate/80">{activity.notes}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-champagne/20 bg-champagne-soft/60 p-4">
              <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-warm-slate/80">Quick Actions</h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={logWhatsApp}
                  disabled={busy}
                  className="flex items-center justify-center gap-2 rounded-xl border border-champagne/20 bg-ivory/95 px-4 py-3 text-sm font-medium text-ink transition-colors hover:bg-ivory/95 disabled:opacity-50"
                >
                  <MessageCircle size={16} />
                  <span>{busy ? "..." : "Copy WhatsApp"}</span>
                </button>
                <button
                  onClick={scheduleViewing}
                  disabled={busy}
                  className="flex items-center justify-center gap-2 rounded-xl bg-teal px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-teal-hover disabled:opacity-50"
                >
                  <Calendar size={16} />
                  <span>{busy ? "..." : "Schedule Viewing"}</span>
                </button>
              </div>
              {feedback && <p className="mt-3 text-xs font-medium text-emerald">{feedback}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
