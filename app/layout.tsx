import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { DataModeProvider, DataModeToggle } from "@/components/DataModeToggle";

const uiFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
});

export const metadata: Metadata = {
  title: "RostaReef.AI — One Tool. No Lost Leads.",
  description:
    "RostaReef.AI — RostaReef's internal CRM & AI Growth Platform. One Tool. No Lost Leads. Every missed call, chat, or click is a lost sale.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${uiFont.variable} font-sans antialiased canvas-light`}
      >
        <DataModeProvider>
          <div className="sticky top-0 z-[90] flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur-md md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-ink">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0B1120] text-[10px] font-bold tracking-tight text-cyan">
                  RR
                </span>
                RostaReef.AI
              </span>
              <span className="hidden h-3 w-px bg-champagne/40 sm:block" />
              <span className="hidden truncate text-[11px] text-warm-slate sm:block">
                One Tool. No Lost Leads. Every missed call, chat, or click is a lost sale.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-2 md:flex">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-warm-slate">
                  Data Mode
                </span>
                <span className="h-3 w-px bg-champagne/40" />
                <span className="text-xs text-warm-slate">Live by default — mock data only in Demo</span>
              </span>
              <DataModeToggle />
            </div>
          </div>
          {children}
        </DataModeProvider>
      </body>
    </html>
  );
}
