import { getSupabaseAdmin } from "@/lib/supabase/server";

const STT_URL = "https://api.sarvam.ai/speech-to-text";
const TTS_URL = "https://api.sarvam.ai/text-to-speech";
const STT_RATE_PER_MINUTE = 0.49;
const TTS_RATE_PER_1000_CHARS = 2;
const ESTIMATED_BITRATE = 24_000;

function graphUrl(path: string): string {
  const version = process.env.META_API_VERSION || "v25.0";
  return `https://graph.facebook.com/${version}${path.startsWith("/") ? path : `/${path}`}`;
}

function phoneNumberId(): string | null {
  return process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || null;
}

function token(): string | null {
  return process.env.WHATSAPP_CLOUD_TOKEN?.trim() || null;
}

export function whatsappConfigured(): boolean {
  return Boolean(token() && phoneNumberId());
}

function extractErrorMessage(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body);
    const candidate =
      parsed?.error?.message ?? parsed?.message ?? parsed?.error?.detail ?? parsed?.detail;
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim().slice(0, 500);
  } catch {
    // Non-JSON body; fall through to the raw text.
  }
  return body.trim().slice(0, 500) || `Request responded ${status}`;
}

async function logAiUsage(row: Record<string, unknown>): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  try {
    await admin.from("ai_usage_logs").insert(row);
  } catch {
    // Usage logging is non-fatal.
  }
}

function estimateMinutes(bytes: number): number {
  return Math.max(0, (bytes * 8) / (ESTIMATED_BITRATE * 60));
}

export async function downloadMedia(mediaId: string): Promise<{ arrayBuffer: ArrayBuffer; mimeType: string }> {
  const apiToken = token();
  if (!apiToken) throw new Error("WHATSAPP_CLOUD_TOKEN is not configured");

  const metaRes = await fetch(graphUrl(`/${mediaId}`), {
    headers: { Authorization: `Bearer ${apiToken}` },
  });
  if (!metaRes.ok) {
    throw new Error(`Media metadata request failed (${metaRes.status})`);
  }
  const meta = (await metaRes.json().catch(() => ({}))) as { url?: string; mime_type?: string };
  if (!meta.url) throw new Error("Media URL not provided by Meta");

  const audioRes = await fetch(meta.url, {
    headers: { Authorization: `Bearer ${apiToken}` },
  });
  if (!audioRes.ok) {
    throw new Error(`Media download failed (${audioRes.status})`);
  }

  const arrayBuffer = await audioRes.arrayBuffer();
  const mimeType = String(meta.mime_type ?? "audio/ogg").split(";")[0].trim() || "audio/ogg";
  return { arrayBuffer, mimeType };
}

export async function uploadMedia(data: ArrayBuffer, mimeType: string): Promise<string> {
  const apiToken = token();
  const id = phoneNumberId();
  if (!apiToken || !id) throw new Error("WhatsApp Cloud credentials are not configured");

  const extension = mimeType.includes("wav") ? "wav" : mimeType.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("file", new Blob([data], { type: mimeType }), `reply.${extension}`);
  form.append("messaging_product", "whatsapp");

  const res = await fetch(graphUrl(`/${id}/media`), {
    method: "POST",
    headers: { Authorization: `Bearer ${apiToken}` },
    body: form,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Media upload failed (${res.status}): ${extractErrorMessage(res.status, body)}`);
  }
  const json = (await res.json().catch(() => null)) as { id?: string } | null;
  if (!json?.id) throw new Error("Media upload did not return an id");
  return json.id;
}

async function sendMessage(waId: string, payload: Record<string, unknown>): Promise<unknown> {
  const apiToken = token();
  const id = phoneNumberId();
  if (!apiToken || !id) throw new Error("WhatsApp Cloud credentials are not configured");

  const res = await fetch(graphUrl(`/${id}/messages`), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: waId,
      ...payload,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`WhatsApp send failed (${res.status}): ${extractErrorMessage(res.status, body)}`);
  }
  return res.json();
}

export function sendText(waId: string, text: string): Promise<unknown> {
  return sendMessage(waId, { type: "text", text: { body: text } });
}

export function sendInteractive(waId: string, body: string, options: string[]): Promise<unknown> {
  const buttons = options.slice(0, 3).map((option, index) => ({
    type: "reply",
    reply: {
      id: `wa_opt_${Date.now()}_${index + 1}`,
      title: option.slice(0, 20),
    },
  }));
  return sendMessage(waId, {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: body },
      action: { buttons },
    },
  });
}

export function sendAudio(waId: string, mediaId: string): Promise<unknown> {
  return sendMessage(waId, { type: "audio", audio: { id: mediaId } });
}

export function sendReply(waId: string, reply: string, options: string[]): Promise<unknown> {
  const usable =
    options.length >= 1 &&
    options.length <= 3 &&
    options.every((option) => option.length > 0 && option.length <= 20);
  return usable ? sendInteractive(waId, reply, options) : sendText(waId, reply);
}

export async function sarvamStt(arrayBuffer: ArrayBuffer, mimeType: string): Promise<string> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) throw new Error("SARVAM_API_KEY is not configured");

  const extension = mimeType.includes("wav") ? "wav" : mimeType.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("file", new Blob([arrayBuffer], { type: mimeType }), `voice-note.${extension}`);
  form.append("model", "saarika:v2");

  const res = await fetch(STT_URL, {
    method: "POST",
    headers: { "api-subscription-key": apiKey },
    body: form,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Sarvam STT failed (${res.status}): ${extractErrorMessage(res.status, body)}`);
  }

  const payload = (await res.json().catch(() => null)) as Record<string, any> | null;
  const transcript = Array.isArray(payload?.transcripts)
    ? payload.transcripts
        .map((item: any) => (typeof item?.text === "string" ? item.text : ""))
        .join("\n")
        .trim()
    : typeof payload?.text === "string"
    ? payload.text
    : typeof payload?.transcript === "string"
    ? payload.transcript
    : "";

  const minutes = estimateMinutes(arrayBuffer.byteLength);
  const costAmount = Number((minutes * STT_RATE_PER_MINUTE).toFixed(4));
  await logAiUsage({
    provider: "sarvam",
    operation: "stt",
    model: "saarika:v2",
    units: Number(minutes.toFixed(2)),
    cost_amount: costAmount,
    currency: "INR",
  });

  return transcript;
}

export async function sarvamTts(
  text: string,
  languageCode: string
): Promise<{ audioBase64: string; mimeType: string; chars: number; costAmount: number }> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) throw new Error("SARVAM_API_KEY is not configured");

  const input = text.slice(0, 500);
  const res = await fetch(TTS_URL, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: [input],
      target_language_code: languageCode,
      model: "bulbul:v4-flash",
      speaker: "kavya_hi_conversational",
      pace: 1.0,
      speech_sample_rate: 22050,
      enable_preprocessing: true,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Sarvam TTS failed (${res.status}): ${extractErrorMessage(res.status, body)}`);
  }

  const payload = (await res.json().catch(() => null)) as Record<string, any> | null;
  const audio =
    payload?.audios?.[0] ??
    payload?.audio ??
    payload?.data?.audios?.[0] ??
    payload?.data?.audio ??
    null;
  if (!audio) throw new Error("Sarvam TTS returned no audio");

  const audioValue = typeof audio === "string" ? audio : JSON.stringify(audio);
  const audioBase64 = audioValue.startsWith("data:") ? audioValue.split(",")[1] ?? audioValue : audioValue;
  const costAmount = Number(((input.length / 1000) * TTS_RATE_PER_1000_CHARS).toFixed(4));

  await logAiUsage({
    provider: "sarvam",
    operation: "tts",
    model: "bulbul:v4-flash",
    units: input.length,
    cost_amount: costAmount,
    currency: "INR",
    language: languageCode,
  });

  return { audioBase64, mimeType: "audio/wav", chars: input.length, costAmount };
}
