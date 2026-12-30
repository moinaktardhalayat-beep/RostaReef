<div align="center">

# RostaReef.AI

<p><strong>Rosta</strong> = growth · <strong>Reef</strong> = friend</p>

<p><em>One Tool. No Lost Leads. Every missed call, chat, or click is a lost sale.</em></p>

![RostaReef.AI](https://img.shields.io/badge/RostaReef.AI-AI%20Growth%20OS-00D4FF?style=flat-square&labelColor=0B1120&color=1D4ED8)
![Next.js](https://img.shields.io/badge/Next.js-14-00D4FF?style=flat-square&labelColor=0B1120&color=1D4ED8)
![TypeScript](https://img.shields.io/badge/TypeScript-5-00D4FF?style=flat-square&labelColor=0B1120&color=1D4ED8)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-00D4FF?style=flat-square&labelColor=0B1120&color=1D4ED8)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-00D4FF?style=flat-square&labelColor=0B1120&color=1D4ED8)

</div>

---

## What It Solves

RostaReef.AI closes the five lead leaks that cost revenue:

1. **Missed calls** — calls that never get answered or logged.
2. **Slow WhatsApp replies** — chats that sit too long before a response.
3. **Missed social comments** — high-intent comments left unanswered.
4. **Slow websites** — visitors who leave before the page loads.
5. **Untracked ads** — spend that cannot be tied to leads.

## Platform Overview

| Tab | Path | What it does |
| --- | --- | --- |
| Dashboard | `/` | KPI cards (the 5 lead leaks), weekly activity chart, top-5 leads, log-activity modal, integration status bar. |
| Leads | `/leads` | Lead list, search, filters, add/edit lead, lead detail drawer, timeline. |
| Activities | `/activities` | Activity log with calls, messages, meetings, and AI screening events. |
| Knowledge Base | `/knowledge-base` | Pricing, services, FAQ, case studies, quote rules. Editable in the UI. |
| Marketing | `/marketing` | Ad performance, social analytics, high-intent comment queue. |
| AI Agents | `/agents` | Meta Ads planner, WhatsApp and voice screening, live message lab. |

The integration status bar shows only the real stack: Supabase, Gemini AI, Sarvam Voice, Meta Ads, WhatsApp, Google Ads.

## Pricing

Prices are seeded in Supabase `knowledge_base`, editable in the UI, and the AI never invents prices. All amounts in AED.

| Item | Price (AED) | Billing | Typical market (AED) |
| --- | --- | --- | --- |
| Platform Setup | 5,000 | One-time | 12,000 |
| Custom Secure Website | 3,000 | One-time | 4,500 |
| Managed Run | 100 / mo | Monthly | 1,000–3,000 / mo |
| AI Ads Production | 200 | One-time | 300 |
| Voice Agent Usage | 300 / 16 full hrs | Usage | ~423 / 16 hrs |
| Meta & Google Ad Spend | Variable | Variable | Paid directly to Meta / Google |
| Custom / Extra Items | Agreed per plan | Custom | Agreed per plan |

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 14 App Router, React 18, TypeScript 5 |
| Styling | Tailwind CSS 3.4, class-variance-authority, clsx, tailwind-merge, lucide-react, recharts |
| Database | Supabase (Postgres) via @supabase/supabase-js 2 |
| LLM | Google Gemini (primary), OpenRouter fallback |
| Voice | Sarvam AI (TTS, STT, voice agents) |
| Messaging | WhatsApp Cloud API, local Baileys demo bridge |
| Ads | Meta Ads, Google Ads |
| Validation | zod |

## Live vs. Demo Mode

The app uses a strict Live (Supabase) vs. Demo (Mock) toggle. In Live mode it talks to Supabase and the configured providers directly. A missing key or a provider failure is shown as an error. There is no silent mock fallback in Live mode. Demo mode uses mock data for preview.

## Quick Start

```bash
npm install
cp .env.local.example .env.local
```

Set these required Supabase values in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

In the Supabase SQL Editor, run `supabase/schema.sql`, then `supabase/knowledge_base.sql`.

```bash
npm run dev
```

The dev server runs on port 3002: `http://localhost:3002`.

## Project Structure

```
RostaReef/
├── app/
│   ├── page.tsx
│   ├── leads/page.tsx
│   ├── activities/page.tsx
│   ├── knowledge-base/page.tsx
│   ├── marketing/page.tsx
│   ├── agents/page.tsx
│   ├── intelligence.tsx
│   ├── layout.tsx
│   ├── globals.css
│   └── api/                  # route handlers
├── src/
│   ├── components/           # UI components
│   ├── lib/                  # data, schemas, services, server helpers
│   └── types/                # TypeScript types
├── supabase/
│   ├── schema.sql
│   ├── seed.sql
│   ├── knowledge_base.sql
│   └── lead_statuses_activities.sql
├── scripts/
│   ├── backfill.mjs
│   └── wa-demo.mjs
├── .env.local.example
├── next.config.mjs
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

## Security Notes

- Keep secrets server-side only. Only `NEXT_PUBLIC_*` values reach the browser.
- Never commit `.env.local` or `.wa-auth/`. Both are git-ignored.
- `/api/integrations/status` returns booleans, never tokens or keys.
- Use the Supabase service-role key only in server code.
- Rotate any token that may have been exposed.
