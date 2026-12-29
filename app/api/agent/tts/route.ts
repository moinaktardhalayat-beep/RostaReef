import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type TtsReq = { text?: string; language?: string };

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const TTS_URL = "https://api.sarvam.ai/text-to-speech";

// App language -> Sarvam target_language_code.
const LANGUAGE_CODES: Record<string, string> = {
  English: "en-IN",
  Hinglish: "hi-IN",
  Hindi: "hi-IN",
  Kannada: "kn-IN",
  Gujarati: "gu-IN",
};

// Sarvam TTS models, newest first. The primary model may be unavailable on a
// given subscription, so we fall through to older bulbul models.
const TTS_MODELS = ["bulbul:v4-flash", "bulbul:v3", "bulbul:v2"];
const SPEAKER = "kavya_hi_conversational";
const MAX_INPUT_CHARS = 500;
// Sarvam Pay-As-You-Go published rate: INR 2 per 1,000 characters.
const RATE_PER_1000_CHARS = 2;

/** Pull the human-readable message out of a Sarvam error body (never secrets). */
function extractSarvamErrorMessage(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body);
    const err = parsed?.error;
    const candidate =
      (typeof err === "string" ? err : err?.message) ??
      err?.detail ??
      parsed?.message ??
      parsed?.detail;
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim().slice(0, 500);
    if (err && typeof err === "object") {
      const flat = Object.values(err)
        .filter((value): value is string => typeof value === "string")
        .join(" ")
        .trim();
      if (flat) return flat.slice(0, 500);
    }
  } catch {
    // Non-JSON body; fall through to the raw text.
  }
  const raw = body.trim();
  return raw || `Sarvam TTS responded ${status}`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as TtsReq;
    const text = (body?.text ?? "").trim();
    if (!text) return NextResponse.json({ error: "text is required" }, { status: 400 });
    if (text.length > 3000) {
      return NextResponse.json({ error: "text too long (max 3000 chars)" }, { status: 400 });
    }
    if (!SARVAM_API_KEY) {
      return NextResponse.json(
        { error: "SARVAM_API_KEY is not configured", code: "SARVAM_UNAVAILABLE" },
        { status: 503 }
      );
    }

    const language = body?.language ?? "English";
    const targetLanguageCode = LANGUAGE_CODES[language] ?? LANGUAGE_CODES.English;

    // Sarvam's REST TTS accepts an array of input strings; cap each input at 500 chars.
    const ttsText = text.slice(0, MAX_INPUT_CHARS);
    const billableChars = ttsText.length;

    const callSarvam = async (model: string) =>
      fetch(TTS_URL, {
        method: "POST",
        headers: {
          "api-subscription-key": SARVAM_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          inputs: [ttsText],
          target_language_code: targetLanguageCode,
          model,
          speaker: SPEAKER,
          pace: 1.0,
          speech_sample_rate: 22050,
          enable_preprocessing: true,
        }),
      });

    const attempted: string[] = [];
    let response: Response | null = null;
    let usedModel = "";

    for (const model of TTS_MODELS) {
      const attempt = await callSarvam(model);
      if (attempt.ok) {
        response = attempt;
        usedModel = model;
        break;
      }
      const bodyText = await attempt.text().catch(() => "");
      attempted.push(`${model} [${attempt.status}]: ${extractSarvamErrorMessage(attempt.status, bodyText)}`);
    }

    if (!response) {
      return NextResponse.json(
        {
          error: attempted[0] ?? "Sarvam TTS request failed",
          details: attempted,
          code: "SARVAM_TTS_ERROR",
        },
        { status: 502 }
      );
    }

    const payload = (await response.json()) as Record<string, any> | null;
    const audio =
      payload?.audios?.[0] ??
      payload?.audio ??
      payload?.data?.audios?.[0] ??
      payload?.data?.audio ??
      null;

    if (!audio) {
      const bodyText = JSON.stringify(payload ?? null).slice(0, 1000);
      return NextResponse.json(
        {
          error: "Sarvam returned no audio",
          code: "SARVAM_NO_AUDIO",
          receivedKeys: payload && typeof payload === "object" ? Object.keys(payload) : [],
          body: bodyText,
        },
        { status: 502 }
      );
    }

    const audioValue = typeof audio === "string" ? audio : JSON.stringify(audio);
    const audioBase64 = audioValue.startsWith("data:") ? audioValue.split(",")[1] ?? audioValue : audioValue;
    const wavDataUrl = audioValue.startsWith("data:") ? audioValue : `data:audio/wav;base64,${audioBase64}`;

    const costAmount = (billableChars / 1000) * RATE_PER_1000_CHARS;

    const admin = getSupabaseAdmin();
    if (admin) {
      try {
        await admin.from("ai_usage_logs").insert({
          provider: "sarvam",
          operation: "tts",
          model: usedModel,
          units: billableChars,
          cost_amount: costAmount,
          currency: "INR",
          language: targetLanguageCode,
        });
      } catch {
        // Usage logging is non-fatal.
      }
    }

    return NextResponse.json({
      audioBase64,
      audio: wavDataUrl,
      provider: "sarvam",
      model: usedModel,
      chars: text.length,
      billableChars,
      costAmount,
      currency: "INR",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
