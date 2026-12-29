import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { readDataModeFromRequest } from "@/lib/data-mode";
import { SupabaseUnavailableError } from "@/lib/server/repository";

export const dynamic = "force-dynamic";

const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
const META_AD_ACCOUNT_ID = process.env.META_AD_ACCOUNT_ID;
const META_API_VERSION = process.env.META_API_VERSION || "v25.0";

const VERSION = META_API_VERSION;

function mapLanguage(raw: unknown): string {
  const l = String(raw ?? "").toLowerCase();
  if (l.includes("hindi")) return "Hindi";
  if (l.includes("kannada")) return "Kannada";
  if (l.includes("gujarati")) return "Gujarati";
  if (l.includes("english")) return "English";
  return "Other";
}

function isRealEmail(email: unknown): string | null {
  if (!email || typeof email !== "string") return null;
  const e = email.trim();
  if (!e.includes("@") || e.endsWith("@facebook.com")) return null;
  return e;
}

export async function POST(request: Request) {
  const mode = readDataModeFromRequest(request);
  if (mode === "mock") {
    return NextResponse.json({ mode: "mock", synced: 0, message: "Switch to Live mode to sync Meta leads" });
  }
  try {
    if (!META_ACCESS_TOKEN || !META_AD_ACCOUNT_ID) {
      return NextResponse.json(
        { error: "META_ACCESS_TOKEN / META_AD_ACCOUNT_ID are not configured" },
        { status: 502 }
      );
    }
    const admin = getSupabaseAdmin();
    if (!admin) throw new SupabaseUnavailableError("Supabase env vars are not configured in live mode");

    // Read last sync watermark.
    const { data: state, error: stateErr } = await admin
      .from("sync_state")
      .select("last_synced_at")
      .eq("provider", "meta_leads")
      .limit(1)
      .single();
    if (stateErr && stateErr.code !== "PGRST116") throw new SupabaseUnavailableError(stateErr.message);
    const lastSyncedAt: string | null = state?.last_synced_at ?? null;

    const rows: Record<string, unknown>[] = [];
    const seen = new Set();

    // Discover pages via /me/accounts (Graph) using the token. The Page Access
    // Token (PAT) returned here is required for the page-scoped endpoints
    // (/conversations, /leadgen_forms, /{form_id}/leads), not the User token.
    const pageIds: string[] = [];
    const pageTokens = new Map<string, string>();
    try {
      const me = await fetch(
        `https://graph.facebook.com/${VERSION}/me/accounts?fields=id,name,access_token&limit=100`,
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` } }
      );
      if (me.ok) {
        const json = await me.json();
        const list = json?.data ?? json ?? [];
        for (const account of list) {
          if (!account?.id) continue;
          pageIds.push(String(account.id));
          const pageToken = typeof account.access_token === "string" ? account.access_token : null;
          if (pageToken) pageTokens.set(String(account.id), pageToken);
        }
      }
    } catch {
      /* ignore */
    }

    const pageTokenFor = (pageId: string): string => pageTokens.get(pageId) ?? META_ACCESS_TOKEN;

    for (const pageId of pageIds) {
      const pageToken = pageTokenFor(pageId);

      // Messenger conversations updated since watermark (or all if none)
      try {
        const params: Record<string, string> = {
          platform: "messenger",
          fields: "id,updated_time,participants,messages.limit(5){message,from,created_time}",
        };
        if (lastSyncedAt) params["since"] = String(Math.floor(new Date(lastSyncedAt).getTime() / 1000));
        const convRes = await fetch(
          `https://graph.facebook.com/${VERSION}/${pageId}/conversations?${new URLSearchParams(params).toString()}`,
          { headers: { Authorization: `Bearer ${pageToken}` } }
        );
        if (convRes.ok) {
          const conv = await convRes.json();
          const convs = conv?.data ?? conv ?? [];
          for (const c of convs) {
            if (!c?.id || seen.has(`meta_msg_${c.id}`)) continue;
            const participants = c.participants?.data ?? c.participants ?? [];
            const leadParticipant =
              (Array.isArray(participants) ? participants.find((p) => String(p.id) !== String(pageId)) : null) ??
              participants[0] ??
              null;
            const leadName =
              leadParticipant?.name ?? leadParticipant?.id ?? c.from?.name ?? "Meta Messenger Lead";
            const msgs = c.messages?.data ?? c.messages ?? [];
            const latestIncoming =
              [...msgs].reverse().find((m) => m?.from?.id !== String(pageId)) ?? msgs[msgs.length - 1] ?? null;
            const snippet =
              (typeof latestIncoming?.message === "string" ? latestIncoming.message : null) ??
              (typeof c.message === "string" ? c.message : null) ??
              "";
            const convDate = c.updated_time ?? c.created_time ?? null;
            const notes = [
              `Page: ${pageId}`,
              convDate ? `Conversation date: ${convDate}` : null,
              snippet ? `Latest message: ${snippet.slice(0, 500)}` : null,
            ]
              .filter(Boolean)
              .join(" | ")
              .slice(0, 1000);

            rows.push({
              external_id: `meta_msg_${c.id}`,
              name: leadName,
              phone: "+0000000000",
              email: null,
              preferred_language: "Other",
              buyer_type: "End-User",
              property_focus: "Inbound",
              status: "New",
              lead_score: 0,
              source: `Meta Messenger (${pageId})`,
              notes,
            });
            seen.add(`meta_msg_${c.id}`);
          }
        }
      } catch {
        /* per-page best-effort */
      }

      // Instant Form leads (all; they are small)
      try {
        const formsRes = await fetch(
          `https://graph.facebook.com/${VERSION}/${pageId}/leadgen_forms?fields=id,name&limit=100`,
          { headers: { Authorization: `Bearer ${pageToken}` } }
        );
        if (formsRes.ok) {
          const forms = await formsRes.json();
          const formList = forms?.data ?? forms ?? [];
          for (const form of formList) {
            if (!form?.id) continue;
            try {
              const leadsRes = await fetch(
                `https://graph.facebook.com/${VERSION}/${form.id}/leads?fields=id,created_time,field_data&limit=100`,
                { headers: { Authorization: `Bearer ${pageToken}` } }
              );
              if (!leadsRes.ok) continue;
              const leads = await leadsRes.json();
              const formLeads = leads?.data ?? leads ?? [];
              for (const l of formLeads) {
                if (!l?.id || seen.has(`meta_form_${l.id}`)) continue;
                const fields = Array.isArray(l.field_data) ? l.field_data : [];
                const get = (name: string) =>
                  fields.find((f: { name?: string; values?: string[] }) =>
                    String(f?.name ?? "").toLowerCase() === name.toLowerCase()
                  )?.values?.[0];
                const fullName = get("full_name") ?? get("full name") ?? "Instant Form Lead";
                const email = isRealEmail(get("email"));
                const phone = get("phone_number") ?? get("phone");
                rows.push({
                  external_id: `meta_form_${l.id}`,
                  name: fullName,
                  phone: typeof phone === "string" && phone.trim() ? phone : "+0000000000",
                  email,
                  preferred_language: mapLanguage(get("language")),
                  buyer_type: "End-User",
                  property_focus: "Inbound",
                  status: "New",
                  lead_score: 0,
                  source: `Meta Ads (${form.name ?? "Lead Form"})`,
                  notes: `Instant form lead created ${l.created_time ?? ""}`.slice(0, 1000),
                });
                seen.add(`meta_form_${l.id}`);
              }
            } catch {
              /* per-form best-effort */
            }
          }
        }
      } catch {
        /* per-page best-effort */
      }
    }

    if (rows.length === 0) {
      return NextResponse.json({ mode: "live", synced: 0, message: "No new Meta leads found" });
    }

    const { error: upErr } = await admin.from("leads").upsert(
      rows.map((r) => ({
        external_id: r.external_id,
        name: r.name,
        phone: r.phone,
        email: r.email,
        preferred_language: r.preferred_language,
        buyer_type: r.buyer_type,
        property_focus: r.property_focus,
        status: r.status,
        lead_score: r.lead_score,
        source: r.source,
        notes: r.notes,
      })),
      { onConflict: "external_id" }
    );
    if (upErr) throw new SupabaseUnavailableError(upErr.message);

    await admin.from("sync_state").upsert(
      { provider: "meta_leads", last_sync_type: "incremental", last_synced_at: new Date().toISOString() },
      { onConflict: "provider" }
    );

    return NextResponse.json({ mode: "live", synced: rows.length });
  } catch (err) {
    if (err instanceof SupabaseUnavailableError) {
      return NextResponse.json(
        { error: err.message, code: "SUPABASE_UNAVAILABLE" },
        { status: 503 }
      );
    }
    const message = err instanceof Error ? err.message : "Meta leads sync failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
