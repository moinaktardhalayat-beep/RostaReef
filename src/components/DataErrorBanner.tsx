"use client";

import { useDataMode } from "@/components/DataModeToggle";

export function DataErrorBanner({
  message,
  hint,
}: {
  message: string;
  hint?: string;
}) {
  const { setMode } = useDataMode();

  return (
    <div className="glass-card p-6 text-center space-y-3 border-rose-500/30 bg-rose-500/5">
      <p className="text-sm text-rose-400 font-medium">{message}</p>
      {hint && <p className="text-[11px] text-warm-slate/80">{hint}</p>}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setMode("mock")}
          className="px-3 py-1.5 rounded-xl bg-amber-500 text-black font-medium text-xs hover:bg-amber-400 transition-colors"
        >
          Switch to Demo (Mock)
        </button>
      </div>
    </div>
  );
}
