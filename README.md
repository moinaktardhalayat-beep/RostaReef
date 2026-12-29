# RostaReef.AI CRM

agency: lead capture and scoring, an AI voice/chat assistant (Sarvam AI + Gemini /
analytics, and a local Baileys WhatsApp demo bridge.

- Live: https://dubai-re-ai-crm.vercel.app/
- Repo: https://github.com/moinaktardhalayat-beep/dubai-re-ai-crm

---

## 1. Project Overview

The CRM stores leads and activities in Supabase, syncs service and market data into
Postgres tables, and serves AI conversations to buyers through web chat, WhatsApp
(Cloud API and a local Baileys demo bridge), and a browser voice test. All third-party
calls run server-side in Route Handlers; the browser only sees the app's own endpoints.

### Core rules

1. **Strict Live vs Demo toggle (zero silent mock fallbacks).** Every read/write
   picks its mode from the `crm_data_mode` cookie (`live` default, or `mock` via the
   in-app DataModeToggle / `POST /api/data-mode`). In `live` mode the app talks to
   Supabase and the configured providers directly. A provider failure or a missing
   key is surfaced as an error (`502`/`503` with a message) — it never silently
   swaps in mock data. The only intentional "mock" responses are explicitly
   labelled ones (e.g. `mode: "mock"` from `/api/analytics/weekly` when Supabase is
   unavailable, or the `mode: "mock"` guard in a sync route when the request is in
   mock mode).
2. **Universal native currency.** Project prices keep the currency supplied by the
   metrics). The app never rewrites a native currency to AED/INR; when a price is
   unknown it displays "Price on request".
3. **No secrets in the client.** `NEXT_PUBLIC_*` vars are the only browser-exposed
   values, and there are no Vapi/Twilio credentials required for the current build.
   `.env.local`, `.wa-auth/` and `.next/` are git-ignored.
4. **Vapi is removed.** Voice runs on Sarvam AI (`bulbul` TTS, Saarika STT, voice
   agents). Twilio Trial is skipped; WhatsApp uses the Cloud API or the local Baileys
   demo bridge.

### Data model (Supabase Postgres, `supabase/schema.sql`)

| Table | Purpose |
| --- | --- |
| `leads` | Buyer records: name, phone/email, language, buyer type, service focus, budgets, status, score, WhatsApp call permission, `external_id` |
| `activities` | Logged interactions (call, message, meeting, note) per lead |
| `ad_metrics_daily` | Meta campaign insights, one row per campaign/day |
| `social_metrics_daily` | Instagram/Facebook post and engagement metrics |
| `social_comments` | High-intent comments with optional `converted_lead_id` |
| `agent_messages` | Stored chat/voice transcripts and summaries |
| `ad_campaign_plans` | Generated Meta campaign plan drafts |
| `sync_state` | Last successful sync per provider (`last_synced_at`, `last_sync_type`) |

Row-level security is enabled on all tables with permissive policies for this
single-tenant internal app; server code uses the service-role key.

---

## 2. Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 14 App Router (Route Handlers, Server Components), React 18, TypeScript 5 |
| Styling | Tailwind CSS 3.4, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `recharts` |
| Database / Auth | Supabase (Postgres + REST via `@supabase/supabase-js` 2) |
| Hosting | Vercel (Node runtime, `force-dynamic` data routes) |
| LLM | Google Gemini (primary) via `GEMINI_API_KEY`/`GEMINI_MODEL`, with OpenRouter fallback (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, default `google/gemma-4-26b-a4b-it:free`) |
| Voice | Sarvam AI — TTS (`bulbul:v4-flash` / `bulbul:v3` / `bulbul:v2`, speaker `kavya_hi_conversational`), STT (Saarika), voice agents via `bulbul` + `kavya_hi_conversational` |
| Meta | Meta Graph API (ad insights `v21.0`, lead ads `v25.0`) and WhatsApp Cloud API (`v21.0`/`v25.0` per call site) |
| Local bridge | Baileys (`@whiskeysockets/baileys`) WhatsApp demo socket + QR, `qrcode-terminal` |
| Validation | `zod` request schemas |
| Misc | `date-fns`, `@types/node` |

`next.config.mjs` sets `reactStrictMode` and `images.unoptimized` so external

---

## 3. Pages and API Routes

### Pages

| Path | What it does |
| --- | --- |
| `/` | Dashboard: KPI stats, top-5 leads for today, weekly activity chart, log-activity modal, integration status bar. Reads `/api/leads/top5` and `/api/analytics/weekly`. |
| `/leads` | Lead list and management; calls `/api/leads` (GET list, POST create) and `/api/leads/[id]` (PATCH), plus `/api/leads/top5`. |
| `/activities` | Activity log; calls `/api/activities` (GET list, POST create). |
| `/marketing` | Marketing Intelligence tabs: Ad Performance, Social Analytics, High-Intent Comments. Tabs render `AdPerformanceTab`, `SocialAnalyticsTab`, and `HighIntentCommentsTab`. |


### API routes

**Agent & voice**

| Route | Method | Behavior |
| --- | --- | --- |
| `/api/agent/tts` | POST | Sarvam text-to-speech. Body `{ text, language }` (≤3000 chars, internal 500-char chunks). Tries `bulbul:v4-flash` → `bulbul:v3` → `bulbul:v2` with speaker `kavya_hi_conversational`, returns base64 audio + data URL + cost. Logs usage to `ai_usage_logs`. |
| `/api/agent/stt` | POST | Multipart audio (`file`, `language`) → Sarvam Saarika (`saarika:v2` / `saarika:v2.5`). Returns `{ transcript, languageCode, provider, currency, model, estimatedMinutes, costAmount }`. |
| `/api/agent/chat` (LLM) | POST | Used by Meta Ads Planner → Ad Copy & Hooks to generate primary text/headline/CTA/3 hooks in the chosen language. |
| `/api/agent/usage` | GET / POST | GET: aggregates `ai_usage_logs` by provider/currency. POST: `{ provider: "sarvam", operation?, duration_seconds?, cost_amount? }` → inserts an `INR` usage row. Rejects other providers with 400. |

**Projects, sync, benchmarks**

| Route | Method | Behavior |
| --- | --- | --- |
| `/api/sync/meta` | POST | Pulls Meta ad insights for `META_AD_ACCOUNT_ID` and upserts `ad_metrics_daily`. |
| `/api/sync/meta-leads` | POST | Reads lead-gen forms/leads from the Meta ad account, maps language, upserts `leads`. |

**Leads, activities, comments, analytics**

| Route | Method | Behavior |
| --- | --- | --- |
| `/api/leads` | GET / POST | List / create leads (live or mock per cookie). |
| `/api/leads/[id]` | PATCH | Update a lead (`leadUpdateSchema`). |
| `/api/leads/top5` | GET | Top-5 leads for a date (query params), used by the dashboard. |
| `/api/activities` | GET / POST | List / log activities; POST updates lead flags. |
| `/api/comments/[id]/convert` | POST | Convert a social comment into a lead (`commentConvertSchema`) and link `converted_lead_id`. |
| `/api/marketing/social` | GET | Live Facebook Page, Instagram Business, and YouTube Data API v3 stats/posts/media/commentThreads with cross-platform high-intent scoring (502 on aggregate failure; per-platform `connected/error` when unconfigured). |
| `/api/social-comments` | GET | List social comments for the current mode. |
| `/api/agent-messages` | GET | List stored agent messages/transcripts for the current mode. |
| `/api/analytics/weekly` | GET | Weekly activity chart + KPIs from Supabase; falls back to labelled `mode: "mock"` when Supabase is unavailable. |
| `/api/analytics/ad-metrics` | GET | Ad metrics for the current mode (mock-labelled fallback). |
| `/api/analytics/social-metrics` | GET | Social metrics for the current mode (mock-labelled fallback). |

**Utility**

| Route | Method | Behavior |
| --- | --- | --- |
| `/api/data-mode` | POST | Sets the `crm_data_mode` cookie (`live`/`mock`). |

**Webhooks**

| Route | Method | Behavior |
| --- | --- | --- |
| `/api/webhooks/whatsapp` | GET | WhatsApp Cloud API `hub.challenge` verification via `WHATSAPP_VERIFY_TOKEN`. |
| `/api/webhooks/whatsapp` | POST | Receives Cloud API messages; handles text/interactive/audio, upserts the lead, replies via Cloud API or the local agent, logs `agent_messages`. |
| `/api/webhooks/whatsapp-twilio` | POST / GET | Twilio-compatible stub: GET returns `{ ok: true, service: "twilio-whatsapp-webhook" }`; POST accepts Twilio form data and routes through the WhatsApp agent when `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN` are set. (Twilio Trial is not part of the current setup.) |

---

## 4. Logins, APIs, Free Tiers and Upgrade Triggers

| Service | Env vars (exact names) | Free tier / notes | Upgrade to paid when |
| --- | --- | --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Free tier: 2 projects, 500 MB DB, 5 GB egress, 50k MAU | Hitting database/egress/MAU limits or needing backups/performance |
| Vercel | (platform login; `NEXT_PUBLIC_APP_URL` optional) | Hobby: 100 GB bandwidth/mo, serverless duration limits | Team/commercial needs or sustained high traffic |
| Google Gemini | `GEMINI_API_KEY`, optional `GEMINI_MODEL` (default `gemini-3.8-flash`) | Free tier with rate limits per model/day | Sustained chat volume or higher quota/latency needs |
| OpenRouter | `OPENROUTER_API_KEY`, optional `OPENROUTER_MODEL` (default `google/gemma-4-26b-a4b-it:free`) | Free models with monthly caps/fair-use | Free-model exhaustion or need for paid models/reliability |
| Sarvam AI | `SARVAM_API_KEY` | Per-minute STT, per-character TTS pricing with free monthly credits | Volume that exceeds free credits (STT ~₹0.49/min; TTS ~₹2 per 1,000 chars) |
| Meta Graph (ads + lead ads) | `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`, optional `META_API_VERSION` (default `v21.0` for insights, `v25.0` for lead ads) | Free Graph API within usage limits | Ad volume/insights needing higher access or longer retention |
| WhatsApp Cloud API | `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN` | Free tier per conversation/pricing rules | Higher messaging volume or paid conversation tiers |
| Local Baileys demo bridge | `WA_DEMO_BASE_URL` (default `https://dubai-re-ai-crm.vercel.app`) | Local/self-hosted demo only; session data lives in `.wa-auth/` | Production messaging should use the Cloud API instead |
| Twilio | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` (optional; stub route only) | Twilio Trial skipped in this project | Not currently required |

> `VAPI_API_KEY`, `NEXT_PUBLIC_VAPI_PUBLIC_KEY`, and Vapi routes/SDK were removed — no Vapi
> integration exists in this codebase.

---

## 5. Obtaining Keys and Tokens

All commands run from the repo root. `.env.local` is local-only; never commit it.

1. **Supabase** — supabase.com → New project → Settings → API: copy
   `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`, `anon` public key →
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `service_role` secret →
   `SUPABASE_SERVICE_ROLE_KEY`. Apply `supabase/schema.sql` (SQL Editor) to create
   tables/policies. Enable the `uuid-ossp` extension if prompted (schema does it).
2. **Google Gemini** — aistudio.google.com → Get API key (or Google Cloud Console →
   APIs & Services → Enable Generative Language API → Create key). Put it in
   `GEMINI_API_KEY`; optionally set `GEMINI_MODEL`.
3. **OpenRouter** — openrouter.ai → Account → Settings → API keys → Create key.
   Put it in `OPENROUTER_API_KEY`; optional `OPENROUTER_MODEL` overrides the default
   free model.
4. **Sarvam AI** — sarvam.ai → sign in → Dashboard → API Keys → create a key →
   `SARVAM_API_KEY`. (TTS/STT keys are the same service key.)
   it open in your browser), approve, and the script registers a public OAuth
   the refresh token on 401. (Requires Node 18+/20+, no extra deps.)
   `uae-real-estate3` (UAE Real Estate) API → subscribe to the **Transactions**
   `uae-real-estate3.p.rapidapi.com` (override only if your subscription uses
7. **Meta Graph & WhatsApp Cloud** — Meta for Developers → create/select an app →
   add "Facebook Login"/Graph API and "WhatsApp" products.
   - Ads: generate a User or System User token with `ads_read`/`ads_management`
     (`META_ACCESS_TOKEN`) and note the ad account ID (`META_AD_ACCOUNT_ID`).
   - WhatsApp: in the WhatsApp Manager app → API Setup, copy the Temporary/Long
    -Lived Access Token (`WHATSAPP_CLOUD_TOKEN`) and the Phone Number ID
     (`WHATSAPP_PHONE_NUMBER_ID`); set a `WHATSAPP_VERIFY_TOKEN` of your own and
     configure the webhook URL `.../api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...`.
   - `META_API_VERSION` overrides the Graph version (defaults are `v21.0` for
     insights and `v25.0` for lead ads/WhatsApp calls).

8. **Twilio (optional stub only)** — `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN`
   if you want the `/api/webhooks/whatsapp-twilio` stub to proxy real messages
   (not required; Twilio Trial is skipped).

---

## 6. Local Development, Scripts, Deployment, Security

### Local development

Requirements: Node 18+ (20+ recommended), npm, and a Supabase project.

```bash
npm install
# create .env.local from .env.local.example and fill in the keys above
npm run dev        # http://localhost:3000
```

Other commands:

```bash
npm run build      # production build (typecheck + route compilation)
npm run start      # serve the production build
npm run lint       # next lint
```

Environment loading: Next loads `.env.local` automatically; `scripts/backfill.mjs`
has a minimal built-in parser and reads `.env.local` (falling back to `process.env`).

### Scripts (`scripts/`)

  Meta ad metrics, and Meta lead-gen leads. Writes `sync_state` and never prints
  Registers a public OAuth client (`http://127.0.0.1:8787/callback`, scope
  `mcp:read`), generates PKCE S256 + state, serves the callback on
  `127.0.0.1:8787`, exchanges the code for tokens, and upserts
  into `.env.local` (preserving other lines). Prints only non-secret output.
- `scripts/wa-demo.mjs`
  Local Baileys WhatsApp demo bridge (QR via `qrcode-terminal`), defaulting to
  `WA_DEMO_BASE_URL` (`https://dubai-re-ai-crm.vercel.app`). Session/auth files
  live in `.wa-auth/`.

### Vercel deployment

1. Push the repo to GitHub (Vercel can also import directly).
2. Vercel → New Project → import the repo; framework preset is Next.js (auto).
3. Add the environment variables from section 4 in the Vercel project settings
   (Production/Preview). Set `NEXT_PUBLIC_APP_URL` if you need a fixed public
   origin for callbacks.
4. Deploy. The build runs `next build`; data routes are dynamic
   (`force-dynamic`) and read the `crm_data_mode` cookie, so Live is the default.
5. Rollback: Vercel → Deployments → select a previous successful deployment →
   ⋯ → **Promote to Production** (instant rollback), or use
   `vercel rollback <deployment-url>` from the CLI if the CLI is installed.

callback for Sarvam Samvaad. `GET` with `area` (case-insensitive match on
community/name), `maxPrice`, `serviceType`, `limit` (default 3, max 10), and
`offset`, `maxHandoverYear` (keep handovers up to that year), and `sortBy`
(`price_desc` default, `price_asc`, or `handover_asc` — earliest handovers first,
client with no mock fallback (503 when unconfigured, 502 on query error) and
returns `{ total, offset, hasMore, projects: [{ name, developer, area, price,
handover }] }` with native currency in `price` or `"Price on request"`.

### Sarvam Voice Agents (Samvaad)

The CRM launches the real 2-way Sarvam Samvaad voice agent from the
"Agent 2 · Live Voice (Sarvam)" card on `/intelligence` using
`@sarvam/voice-agents-sdk/browser` (`ConversationAgent` + `BrowserAudioInterface`).
The browser never holds a Sarvam key: `POST /api/agent/sarvam-session` runs
server-side with `SARVAM_VOICE_AGENTS_API_KEY`, `SARVAM_ORG_ID`,
`SARVAM_WORKSPACE_ID` and `SARVAM_AGENT_ID`, lists existing deployments, and
returns a session handle (or an explicit 503/502 error when credentials or a
committed deployment are missing). Failure modes surface in the card — no mock
fallbacks.

The browser SDK (`@sarvam/voice-agents-sdk`) is configured with
`apiKey: ""` and `baseUrl: "/api/agent/sarvam-session/"` (trailing slash); the
catch-all route `/api/agent/sarvam-session/[...path]` forwards the joined path to
`https://apps.sarvam.ai/api/app-runtime/orgs/...` (skipping a duplicate
`/app-runtime` if the path already contains it) (SARVAM_VOICE_AGENTS_BASE_URL override)
with `X-API-Key: SARVAM_VOICE_AGENTS_API_KEY` (GET/POST/PUT/PATCH/DELETE), so the
key stays server-side. The component uses `ConversationAgent` +
`BrowserAudioInterface` (16 kHz in/out, `InteractionType.CALL`,
`user_identifier_type: "custom"`), maps `AgentState` to the status badge
(IDLE/CONNECTING/CONNECTED/LISTENING/SPEAKING/ERROR), appends USER/BOT turns in
`transcriptCallback`, and cleans up in `endCallback`/unmount. Start calls
`agent.start()`, End calls `agent.stop()`, and microphone errors
(`NotAllowedError`, `NotFoundError`, `NotReadableError`) are shown explicitly. The endpoint follows the docs at
`docs.sarvam.ai/voice-agents/deploy/deploy-with-code.md`,
`.../deploy/sdks/web.md`, and `/api-reference/deployments/{create,list}.md`.

### Security checklist

- Never commit `.env.local` (git-ignored) or `.wa-auth/` (WhatsApp session keys,
  git-ignored). Keep secrets in Vercel env vars or a secrets manager.
- Never print or log tokens/keys (the MCP login script and routes deliberately
  print values only as "hidden"; `/api/integrations/status` returns booleans).
- Use the service-role key only server-side; the browser uses the anon key and
  your own Route Handlers.
- Verify WhatsApp webhooks with `WHATSAPP_VERIFY_TOKEN`; keep `next.config.mjs`
- Rotate any token that may have been exposed; re-run
- Keep dependencies patched (`npm audit`, `npm ci` in CI) and review Vercel
  deployment permissions.
