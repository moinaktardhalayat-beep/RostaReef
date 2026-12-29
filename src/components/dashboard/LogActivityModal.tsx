"use client";

import { useEffect, useState } from "react";
import { Plus, Phone, MessageCircle, Video, Clock, Building2, X, Loader2 } from "lucide-react";
import { useApiData } from "@/lib/useApiData";
import type { Lead } from "@/types";

type ActivityType = "Call Made" | "WhatsApp Sent" | "Meeting Set" | "Follow-up Scheduled" | "Site Visit";

const ACTIVITY_TYPES: Array<{ label: ActivityType; icon: React.ElementType }> = [
  { label: "Call Made", icon: Phone },
  { label: "WhatsApp Sent", icon: MessageCircle },
  { label: "Meeting Set", icon: Video },
  { label: "Follow-up Scheduled", icon: Clock },
  { label: "Site Visit", icon: Building2 },
];

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (leadId: string, activityType: ActivityType, notes: string) => void;
};

export function LogActivityModal({ open, onClose, onSubmit }: Props) {
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [activityType, setActivityType] = useState<ActivityType>("Call Made");
  const [notes, setNotes] = useState("");

  const { data: leadsData, loading: leadsLoading } = useApiData<{ leads: Lead[] }>("/api/leads");
  const leads = leadsData?.leads ?? [];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const canSubmit = Boolean(selectedLeadId) && notes.trim().length > 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Log Activity"
        className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto p-6 bg-[rgb(var(--card))] border border-champagne/20 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-ink">Log Activity</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-warm-slate/80 hover:text-ink transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium text-ink mb-2">Lead</p>
            <div className="flex flex-wrap gap-2">
              {leadsLoading && <span className="text-xs text-warm-slate/80">Loading leads…</span>}
              {!leadsLoading && leads.length === 0 && (
                <span className="text-xs text-warm-slate/80">No leads in this data mode.</span>
              )}
              {leads.map((l: Lead) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedLeadId(l.id)}
                  className={`px-3 py-1.5 rounded-full border text-sm transition-colors ${
                    selectedLeadId === l.id
                      ? "bg-teal text-white border-[#111827]"
                      : "bg-champagne-soft/60 border-champagne/20 text-warm-slate hover:text-ink hover:border-champagne/30"
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-ink mb-2">Activity Type</p>
            <div className="grid grid-cols-2 gap-2">
              {ACTIVITY_TYPES.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => setActivityType(t.label)}
                    className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl border text-xs transition-colors ${
                      activityType === t.label
                        ? "bg-champagne-soft/60 border-champagne/30 text-ink"
                        : "border-champagne/20 text-warm-slate/80 hover:border-champagne/30 hover:text-ink"
                    }`}
                  >
                    <Icon size={18} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-ink mb-2">Notes</p>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[80px] p-3 rounded-xl bg-champagne-soft/60 border border-champagne/20 text-ink focus:border-champagne focus:ring-1 focus:ring-champagne outline-none resize-none placeholder-warm-slate/70"
              placeholder="Add activity notes..."
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-champagne/30 text-warm-slate hover:bg-[#EFEDE8] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selectedLeadId || !notes.trim()) return;
              onSubmit(selectedLeadId, activityType, notes);
              onClose();
            }}
            disabled={!canSubmit}
            className="px-4 py-2 rounded-xl bg-teal text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-teal-hover transition-colors"
          >
            Log Activity
          </button>
        </div>
      </div>
    </div>
  );
}
