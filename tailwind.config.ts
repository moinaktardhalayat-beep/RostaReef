import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // RostaReef.AI — clean cool-light canvas, obsidian rail, cyan + royal blue accents
        alabaster: "rgb(var(--alabaster))",
        sandstone: {
          DEFAULT: "rgb(var(--sandstone))",
          line: "rgb(var(--sandline))",
        },
        ivory: {
          DEFAULT: "rgb(var(--ivory))",
          border: "rgb(var(--ivory-border))",
        },
        ink: "rgb(var(--ink))",
        "warm-slate": "rgb(var(--warm-slate))",
        teal: {
          DEFAULT: "#1D4ED8",
          hover: "#1E40AF",
          soft: "#EFF6FF",
        },
        cyan: {
          DEFAULT: "#00D4FF",
          soft: "#E0F7FF",
        },
        slate: {
          50: "#F8FAFC",
          100: "#F1F5F9",
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
          800: "#1E293B",
          900: "#0F172A",
        },
        royal: {
          DEFAULT: "#1D4ED8",
          hover: "#1E40AF",
        },
        // Legacy accent token kept for existing components; remapped to cyan highlights.
        champagne: {
          DEFAULT: "#00D4FF",
          soft: "#E0F7FF",
          50: "#F0FCFF",
          100: "#E0F7FF",
          200: "#BAE6FF",
          300: "#7DD3FC",
          400: "#38BDF8",
          500: "#00D4FF",
          600: "#0891B2",
          700: "#0E7490",
          800: "#155E75",
          900: "#164E63",
        },
        emerald: {
          DEFAULT: "#0F766E",
          soft: "#ECFDF5",
        },
        background: "rgb(var(--background))",
        foreground: "rgb(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 8px)",
      },
      fontFamily: {
        display: ['"Inter"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ['"Inter"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        brochure:
          "0 1px 2px rgba(15,23,42,0.04), 0 10px 30px -18px rgba(15,23,42,0.18)",
        lift: "0 4px 8px rgba(15,23,42,0.05), 0 18px 44px -24px rgba(29,78,216,0.24)",
      },
    },
  },
  plugins: [],
};
export default config;
