import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { generateAgentReply } from "@/lib/server/agent-reply";
import {
  downloadMedia,
  sendAudio,
  sendReply,
  sendText,
  sarvamStt,
  sarvamTts,
  uploadMedia,
  whatsappConfigured,
} from "@/lib/server/whatsapp";

export const dynamic = "force-dynamic";

function languageCodeFor(language: string): string {
  switch (language) {
    case "Hindi":
    case "Hinglish":
      return "hi-IN";
    case "Kannada":
      return "kn-IN";
    case "Gujarati":
      return "gu-IN";
    default:
      return "en-IN";
  }
}

async function upsertWhatsappLead(
  admin: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  waId: string,
  name: string
) {
  const { data, error } = await admin
    .from("leads")
    .upsert(
      {
        external_id: `wa_${waId}`,
        name,
        phone: waId,
        source: "WhatsApp",
      },
      { onConflict: "external_id" }
    )
    .select(
      "id,name,phone,source,preferred_language,buyer_type,property_focus,budget_min_aed,budget_max_aed,notes"
    )
    .single();

  if (error) throw new Error(error.message);
  return data;
}

async function processWhatsappWebhook(body: any) {
  try {
    const value = body?.entry?.[0]?.changes?.[0]?.value;
    const message = value?.messages?.[0];
    const contact = value?.contacts?.[0];
    if (!message || !contact) return;

    const waId = contact.wa_id;
    const name = contact.profile?.name ?? "WhatsApp lead";
    if (!waId) return;

    const admin = getSupabaseAdmin();
    if (!admin) return;

    const lead = await upsertWhatsappLead(admin, waId, name);
    if (!whatsappConfigured()) return;

    let text = "";
    let isAudio = false;

    if (message.type === "text") {
      text = message.text?.body ?? "";
    } else if (message.type === "interactive") {
      text =
        message.interactive?.button_reply?.title ??
        message.interactive?.list_reply?.title ??
        "";
    } else if (message.type === "audio") {
      isAudio = true;
      const mediaId = message.audio?.id;
      if (mediaId) {
        try {
          const media = await downloadMedia(mediaId);
          text = await sarvamStt(media.arrayBuffer, media.mimeType);
        } catch (err) {
          console.error(
            "WhatsApp audio processing failed:",
            err instanceof Error ? err.message : err
          );
        }
      }
    }

    if (!text?.trim()) {
      if (isAudio) {
        await sendText(
          waId,
          "Sorry, I couldn't transcribe that voice note. Could you share your requirement in text?"
        );
      }
      return;
    }

    const result = await generateAgentReply({
      messages: [{ role: "user", content: text }],
      lead,
      maxOptions: 3,
      primaryModel: "gemini-3.5-flash-lite",
    });

    await sendReply(waId, result.reply, result.options);

    if (isAudio) {
      try {
        const tts = await sarvamTts(result.reply, languageCodeFor(result.extracted.language));
        const audioBuffer = Buffer.from(tts.audioBase64, "base64");
        const mediaId = await uploadMedia(
          audioBuffer.buffer.slice(
            audioBuffer.byteOffset,
            audioBuffer.byteOffset + audioBuffer.byteLength
          ) as ArrayBuffer,
          tts.mimeType
        );
        await sendAudio(waId, mediaId);
      } catch (err) {
        console.error("WhatsApp voice reply failed:", err instanceof Error ? err.message : err);
      }
    }
  } catch (err) {
    console.error("WhatsApp webhook processing failed:", err instanceof Error ? err.message : err);
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const verifyToken = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && expected && verifyToken && verifyToken === expected && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (body) void processWhatsappWebhook(body);
  return NextResponse.json({ status: "received" }, { status: 200 });
}
