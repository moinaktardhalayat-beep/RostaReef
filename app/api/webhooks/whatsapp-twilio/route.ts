import { NextResponse } from "next/server";
import { generateAgentReply } from "@/lib/server/agent-reply";

const TWILIO_API = "https://api.twilio.com/2010-04-01";

const FALLBACK_MESSAGE =
  "Hi, thanks for reaching out. I'm having a temporary issue — please try again in a moment.";

function emptyTwiML(): NextResponse {
  return new NextResponse(
    '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
    {
      status: 200,
      headers: { "Content-Type": "text/xml; charset=utf-8" },
    }
  );
}

type SendResult = { ok: boolean; configured: boolean; sid?: string; error?: string };

async function sendWhatsappMessage(to: string, from: string, body: string): Promise<SendResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    console.warn("Twilio credentials are not configured; WhatsApp reply was not sent.");
    return { ok: false, configured: false };
  }

  const res = await fetch(`${TWILIO_API}/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
  });

  const responseText = await res.text().catch(() => "");
  let sid: string | undefined;
  if (res.ok) {
    try {
      sid = JSON.parse(responseText)?.sid;
    } catch {
      /* ignore */
    }
  }

  if (res.ok) {
    console.log(`Twilio WhatsApp message sent: status=${res.status} sid=${sid ?? "unknown"}`);
  } else {
    console.log(`Twilio WhatsApp message failed: status=${res.status} body=${responseText.slice(0, 500)}`);
  }

  return res.ok
    ? { ok: true, configured: true, sid }
    : { ok: false, configured: true, error: responseText.slice(0, 500) };
}

export async function POST(req: Request) {
  let from = "";
  let to = "";
  let body = "";
  let profileName = "";

  try {
    const form = await req.formData();
    from = String(form.get("From") ?? "");
    to = String(form.get("To") ?? "");
    body = String(form.get("Body") ?? "").trim();
    profileName = String(form.get("ProfileName") ?? "").trim();

    if (!body) return emptyTwiML();

    const result = await generateAgentReply({
      messages: [{ role: "user", content: body }],
      lead: {
        name: profileName || undefined,
        phone: from || undefined,
        source: "Twilio",
      },
      maxOptions: 4,
      primaryModel: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    });

    await sendWhatsappMessage(from, to, result.reply);
    return emptyTwiML();
  } catch (err) {
    console.error("Twilio WhatsApp webhook failed:", err);

    if (body && from && to) {
      const credentials = Boolean(
        process.env.TWILIO_ACCOUNT_SID?.trim() && process.env.TWILIO_AUTH_TOKEN?.trim()
      );
      if (credentials) {
        try {
          await sendWhatsappMessage(from, to, FALLBACK_MESSAGE);
        } catch {
          /* ignore fallback failures */
        }
      }
    }

    return emptyTwiML();
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "twilio-whatsapp-webhook" });
}
