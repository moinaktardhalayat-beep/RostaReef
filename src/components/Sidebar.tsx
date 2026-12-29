"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Activity,
  BookOpen,
  BarChart3,
  Bot,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";

const navItems = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Leads", href: "/leads", icon: Users },
  { name: "Activities", href: "/activities", icon: Activity },
  { name: "Knowledge Base", href: "/knowledge-base", icon: BookOpen },
  { name: "Marketing", href: "/marketing", icon: BarChart3 },
  { name: "AI Agents", href: "/agents", icon: Bot },
];

export function Sidebar({ isOpen }: { isOpen: boolean }) {
  const pathname = usePathname();

  return (
    <aside
      className={`sidebar-rail sticky top-[52px] z-40 h-[calc(100vh-52px)] w-60 shrink-0 overflow-y-auto border-r border-white/10 backdrop-blur transition-transform duration-300 ease-in-out ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      } md:translate-x-0 md:relative md:!translate-x-0`}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between pt-5 px-5">
          <Link
            href="/"
            className="group flex items-center gap-3"
            title="RostaReef.AI — One Tool. No Lost Leads. Every missed call, chat, or click is a lost sale."
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan/60 bg-gradient-to-br from-[#0E2A3A] to-[#0B1220] font-sans text-[11px] font-bold tracking-[0.06em] text-cyan shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition-transform group-hover:scale-105">
              RR
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="font-display text-lg font-semibold tracking-tight text-[#F8FAFC]">
                RostaReef<span className="text-cyan">.AI</span>
              </span>
              <span className="truncate text-[9px] font-medium uppercase tracking-[0.16em] text-slate-400">
                AI Growth OS
              </span>
            </span>
          </Link>
          <button className="p-2 text-white/70 hover:text-white md:hidden" aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-4 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`relative flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-cyan/50 bg-white/10 text-white"
                    : "border-transparent text-slate-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                {isActive && (
                  <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full bg-cyan shadow-[0_0_10px_rgba(0,212,255,0.8)]" />
                )}
                <Icon size={18} className={`shrink-0 ${isActive ? "text-cyan" : "text-slate-400"}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-2 py-3">
            <ShieldCheck size={16} className="shrink-0 text-cyan" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-[#F8FAFC]">RostaReef.AI CRM</p>
              <p className="text-[10px] text-slate-400">One Tool. No Lost Leads.</p>
            </div>
            <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-cyan" />
          </div>
        </div>
      </div>
    </aside>
  );
}

export function MobileSidebarOverlay({ isOpen }: { isOpen: boolean }) {
  if (!isOpen) return null;
  return <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden" />;
}

export function MobileMenuToggle({ isOpen, onToggle }: { isOpen: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className="p-2 text-ink hover:text-ink"
      aria-label="Open menu"
    >
      {isOpen ? <X size={22} /> : <Menu size={22} />}
    </button>
  );
}
