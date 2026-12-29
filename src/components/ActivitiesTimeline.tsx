"use client";

import { Activity } from "@/types";
import {
  MessageCircle,
  Phone,
  Video,
  Bot,
  Building,
  Calendar,
  UserCheck,
} from "lucide-react";

const ICONS: Record<string, { icon: any; color: string }> = {
  "WhatsApp Sent": { icon: MessageCircle, color: "text-emerald-400 bg-teal-soft/10" },
  "Call Made": { icon: Phone, color: "text-blue-400 bg-blue-500/10" },
  "Meeting Set": { icon: Video, color: "text-indigo-400 bg-indigo-500/10" },
  "Voice AI Screened": { icon: Bot, color: "text-champagne bg-[#F3EBDD]" },
  "Site Visit": { icon: Building, color: "text-teal-400 bg-teal-500/10" },
  "Follow-up Scheduled": { icon: Calendar, color: "text-amber-400 bg-amber-500/10" },
};

export function ActivitiesTimeline({ activities }: { activities: Activity[] }) {
  return (
    <div className="glass-card overflow-hidden fade-in" style={{ animationDelay: "300ms" }}>
      <div className="p-6 border-b border-champagne/20">
        <h3 className="text-lg font-bold text-ink">Recent Activities</h3>
        <p className="text-[11px] text-warm-slate/80 mt-1">
          Latest lead interactions and AI screening events
        </p>
      </div>
      <div className="p-6 relative">
        <div className="absolute left-3 top-0 bottom-0 w-px bg-champagne-soft/60" />
        {activities.slice(0, 6).map((activity) => {
          const { icon: Icon, color } = ICONS[activity.activity_type] ?? {
            icon: UserCheck,
            color: "text-warm-slate/80 bg-[#EFEDE8]",
          };
          return (
            <div
              key={activity.id}
              className="relative pl-10 pb-8 last:pb-0"
            >
              <div className="absolute left-0 top-2 w-2 h-2 rounded-full border border-champagne/20 bg-[rgb(var(--card))]" />
              <div className="absolute left-0 top-0 w-5 h-5 rounded-full flex items-center justify-center border border-champagne/20 {color}">
                <Icon size={14} className="shrink-0" />
              </div>
              <div>
                <p className="text-sm font-medium text-ink">{activity.outcome}</p>
                <p className="text-xs text-warm-slate mt-0.5">{activity.notes}</p>
                <p className="text-[10px] text-warm-slate/80 mt-1">
                  {new Date(activity.occurred_at).toLocaleDateString("en-GB")}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
