"use client";

import {
  PhoneMissed,
  MessageCircleWarning,
  MessagesSquare,
  Globe,
  Target,
} from "lucide-react";

const stats = [
  {
    label: "Missed Calls",
    value: "12",
    icon: PhoneMissed,
    color: "text-rose-600",
    subtitle: "Unanswered inbound calls this week",
  },
  {
    label: "Slow WhatsApp Replies",
    value: "8",
    icon: MessageCircleWarning,
    color: "text-amber-600",
    subtitle: "Replies beyond 5 minutes",
  },
  {
    label: "Social Comments",
    value: "47",
    icon: MessagesSquare,
    color: "text-cyan-600",
    subtitle: "High-intent comments detected",
  },
  {
    label: "Website Leads",
    value: "23",
    icon: Globe,
    color: "text-teal",
    subtitle: "Form submissions this week",
  },
  {
    label: "Ad Tracking",
    value: "94%",
    icon: Target,
    color: "text-emerald-600",
    subtitle: "Leads attributed to campaigns",
  },
];

export function KPIStats() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className="glass-card p-4 fade-in"
            style={{ animationDelay: `${index * 60}ms` }}
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
                  {stat.label}
                </p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-slate-900">
                  {stat.value}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">{stat.subtitle}</p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                <Icon size={16} className={stat.color} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
