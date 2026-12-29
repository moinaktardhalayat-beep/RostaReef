import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const STT_URL = "https://api.sarvam.ai/speech-to-text";
const RATE_PER_MINUTE = 0.49;
const ESTIMATED_BITRATE = 24_000;
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const LANGUAGE_CODES: Record<string, string> = {
  English: "en-IN",
  Hinglish: "hi-IN",
  Hindi: "hi-IN",
  Kannada: "kn-IN",
  Gujarati: "gu-IN",
};

function extractErrorMessage(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body);
    const candidate =
      parsed?.error?.message ?? parsed?.message ?? parsed?.error?.detail ?? parsed?.detail;
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim().slice(0, 500);
  } catch {
    // Non-JSON body; fall through to the raw text.
  }
  return body.trim().slice(0, 500) || `Sarvam STT responded ${status}`;
}

export async function POST(request: Request) {
  try {
    if (!SARVAM_API_KEY) {
      return NextResponse.json(
        { error: "SARVAM_API_KEY is not configured", code: "SARVAM_UNAVAILABLE" },
        { status: 503 }
      );
    }

    const form = await request.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
    }

    const file = form.get("file");
    if (!(file instanceof Blob)) {
      return NextResponse.json({ error: "audio file is required" }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "audio file is empty" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "audio file is too large (max 25 MB)" }, { status: 413 });
    }

    const language = String(form.get("language") ?? "English").trim() || "English";
    const requestedLanguageCode = LANGUAGE_CODES[language] ?? "en-IN";

    const durationMinutes = Math.max(0, (file.size * 8) / (ESTIMATED_BITRATE * 60));
    const costAmount = Number((durationMinutes * RATE_PER_MINUTE).toFixed(4));

    const callStt = async (model: string) => {
      const body = new FormData();
      const cleanBlob = new Blob([await file.arrayBuffer()], { type: (file.type || "audio/webm").split(";")[0].trim() });
      body.append("file", cleanBlob, file.name || "audio.webm");
      body.append("model", model);
      body.append("language_code", requestedLanguageCode);
      return fetch(STT_URL, {
        method: "POST",
        headers: { "api-subscription-key": SARVAM_API_KEY },
        body,
      });
    };

    const attempted: string[] = [];
    let response: Response | null = null;
    let usedModel = "";

    for (const model of ["saarika:v2", "saarika:v2.5"]) {
      const attempt = await callStt(model);
      if (attempt.ok) {
        response = attempt;
        usedModel = model;
        break;
      }
      const bodyText = await attempt.text().catch(() => "");
      attempted.push(`${model} [${attempt.status}]: ${extractErrorMessage(attempt.status, bodyText)}`);
    }

    if (!response) {
      return NextResponse.json(
        {
          error: attempted[0] ?? "Sarvam STT request failed",
          details: attempted,
          code: "SARVAM_STT_ERROR",
        },
        { status: 502 }
      );
    }

    const payload = (await response.json().catch(() => null)) as Record<string, any> | null;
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

    const detectedLanguageCode =
      (typeof payload?.language_code === "string" && payload.language_code) ||
      (typeof payload?.language === "string" && payload.language) ||
      requestedLanguageCode;

    const admin = getSupabaseAdmin();
    if (admin) {
      try {
        await admin.from("ai_usage_logs").insert({
          provider: "sarvam",
          operation: "stt",
          model: usedModel,
          units: Number(durationMinutes.toFixed(2)),
          cost_amount: costAmount,
          currency: "INR",
          language: detectedLanguageCode,
        });
      } catch {
        // Usage logging is non-fatal.
      }
    }

    return NextResponse.json({
      transcript,
      languageCode: detectedLanguageCode,
      provider: "sarvam",
      currency: "INR",
      model: usedModel,
      estimatedMinutes: Number(durationMinutes.toFixed(2)),
      costAmount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Speech-to-text failed" },
      { status: 500 }
    );
  }
}
