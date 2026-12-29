"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Radio, Sparkles } from "lucide-react";
import {
  DATA_MODE_COOKIE,
  readDataModeClient,
  type DataMode,
} from "@/lib/data-mode";

interface DataModeContextValue {
  mode: DataMode;
  setMode: (mode: DataMode) => Promise<void>;
  refreshKey: number;
}

const DataModeContext = createContext<DataModeContextValue | null>(null);

export function DataModeProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [mode, setModeState] = useState<DataMode>(readDataModeClient);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setModeState(readDataModeClient());
  }, []);

  const setMode = useCallback(async (next: DataMode) => {
    try {
      await fetch("/api/data-mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: next }),
      });
    } catch {
      // best-effort; still update local UI
    }
    document.cookie = `${DATA_MODE_COOKIE}=${next}; path=/; SameSite=Lax; Max-Age=31536000`;
    setModeState(next);
    setRefreshKey((k) => k + 1);
    router.refresh();
  }, [router]);

  return (
    <DataModeContext.Provider value={{ mode, setMode, refreshKey }}>
      {children}
    </DataModeContext.Provider>
  );
}

export function useDataMode(): DataModeContextValue {
  const ctx = useContext(DataModeContext);
  if (!ctx) {
    throw new Error("useDataMode must be used within a DataModeProvider");
  }
  return ctx;
}

export function DataModeToggle() {
  const { mode, setMode } = useDataMode();
  const isLive = mode === "live";

  return (
    <div className="flex items-center gap-1 rounded-full border border-champagne/30 bg-ivory/95 p-1 shadow-brochure">
      <button
        type="button"
        onClick={() => setMode("live")}
        aria-pressed={isLive}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition-all ${
          isLive
            ? "border border-teal/30 bg-teal-soft text-teal"
            : "text-warm-slate hover:bg-champagne-soft/60 hover:text-ink"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${isLive ? "animate-pulse bg-teal-soft" : "bg-warm-slate/40"}`} />
        Live (Supabase)
      </button>
      <button
        type="button"
        onClick={() => setMode("mock")}
        aria-pressed={!isLive}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition-all ${
          !isLive
            ? "border border-amber-300 bg-amber-50 text-amber-800"
            : "text-warm-slate hover:bg-champagne-soft/60 hover:text-ink"
        }`}
      >
        <Sparkles size={12} className={!isLive ? "text-amber-600" : ""} />
        Demo (Mock)
        {!isLive && (
          <span className="ml-0.5 rounded-full bg-champagne-soft px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#6E5A38]">
            DEMO MODE
          </span>
        )}
      </button>
    </div>
  );
}
