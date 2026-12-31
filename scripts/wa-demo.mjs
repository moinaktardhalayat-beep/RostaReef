#!/usr/bin/env node
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-terminal";
import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage,
  decryptPollVote,
  getKeyAuthor,
  jidNormalizedUser,
} from "@whiskeysockets/baileys";

const BASE_URL = (process.env.WA_DEMO_BASE_URL ?? "https://dubai-re-ai-crm.vercel.app").replace(/\/+$/, "");
const AUTH_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".wa-auth");
const MAX_HISTORY = 12;

const ALLOWED_SENDER_VARIANTS = new Set([
  "9845083909",
  "919845083909",
  "09845083909",
  "111158216388717",
]);

const histories = new Map();
const sentPolls = new Map();

function stamp() {
  return new Date().toISOString();
}

function preview(text, max = 80) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

function isAllowedSender(jid) {
  if (!jid) return false;
  if (jid.endsWith("@g.us") || jid.endsWith("@broadcast") || jid.endsWith("@newsletter")) {
    return false;
  }
  const digits = jid.split("@")[0].replace(/\D/g, "");
  return ALLOWED_SENDER_VARIANTS.has(digits) || digits.endsWith("9845083909");
}

function pushMessage(jid, role, content) {
  const history = histories.get(jid) ?? [];
  history.push({ role, content });
  if (history.length > MAX_HISTORY) {
    history.splice(0, history.length - MAX_HISTORY);
  }
  histories.set(jid, history);
  return history;
}

function extractText(msg) {
  const m = msg?.message;
  if (!m) return "";
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ""
  ).trim();
}

function extractProjectOptions(reply) {
  const matches = [...String(reply).matchAll(/^\s*[1-3]\.\s+(.+)$/gm)];
  return matches
    .map((m) => m[1].split(/\s+[—–-]\s+/)[0].trim())
    .filter(Boolean)
    .slice(0, 3);
}

async function sendOptionsPoll(conn, jid, options, replyText = "") {
  const projectOpts = extractProjectOptions(replyText);
  const baseOpts =
    projectOpts.length >= 2
      ? projectOpts
      : Array.isArray(options)
      ? options.filter(Boolean).map(String).slice(0, 3)
      : [];

  const pollValues = [...baseOpts];
  if (pollValues.length > 0 && !pollValues.some((o) => /view more/i.test(o))) {
    pollValues.push("View more options");
  }
  if (pollValues.length < 2) return;

  const cleanValues = pollValues.map((o) => String(o).slice(0, 100));

  try {
    const pollMsg = await conn.sendMessage(jid, {
      poll: {
        name: projectOpts.length >= 2 ? "Select a project for details:" : "Choose an option:",
        values: cleanValues,
        selectableCount: 1,
      },
    });
    if (pollMsg?.key?.id) {
      sentPolls.set(pollMsg.key.id, { msg: pollMsg, values: cleanValues });
    }
    console.log(`[wa-demo] ${stamp()} poll sent (${cleanValues.length} options): ${cleanValues.join(" | ")}`);
  } catch (pollErr) {
    console.warn(
      "[wa-demo]",
      stamp(),
      "poll send failed:",
      pollErr instanceof Error ? pollErr.message : pollErr
    );
  }
}

async function askAgent(history) {
  const res = await fetch(`${BASE_URL}/api/agent/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: history, channel: "whatsapp" }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `Chat request failed (${res.status})`);
  const reply = typeof data.reply === "string" ? data.reply.trim() : "";
  if (!reply) throw new Error("Chat response contained an empty reply");
  const options = Array.isArray(data.options) ? data.options.filter(Boolean).map(String) : [];
  return { reply, options, provider: data.provider, modelUsed: data.modelUsed };
}

async function transcribe(buffer) {
  const form = new FormData();
  form.append("file", new Blob([buffer], { type: "audio/ogg" }), "voice.ogg");
  const res = await fetch(`${BASE_URL}/api/agent/stt`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? `STT request failed (${res.status})`);
  const transcript =
    (typeof data.transcript === "string" && data.transcript.trim()) ||
    (typeof data.text === "string" && data.text.trim()) ||
    "";
  if (!transcript) throw new Error("STT response contained an empty transcript");
  return transcript;
}

async function ttsAudio(text) {
  const res = await fetch(`${BASE_URL}/api/agent/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`TTS request failed (${res.status}): ${preview(errText, 120)}`);
  }
  const contentType = res.headers.get("content-type") || "audio/ogg; codecs=opus";
  if (contentType.includes("application/json")) {
    const data = await res.json();
    const b64 = data?.audioBase64 || data?.audio || "";
    if (!b64) throw new Error("TTS JSON response missing audio data");
    return {
      buffer: Buffer.from(b64, "base64"),
      mimeType: data?.mimeType || "audio/ogg; codecs=opus",
    };
  }
  const arrayBuf = await res.arrayBuffer();
  return { buffer: Buffer.from(arrayBuf), mimeType: contentType };
}

async function handlePollTap(conn, jid, message) {
  const pollUpdate = message.message?.pollUpdateMessage;
  if (!pollUpdate) return false;

  const targetId = pollUpdate.pollCreationMessageKey?.id;
  const saved = targetId ? sentPolls.get(targetId) : null;
  const pollEncKey = saved?.msg?.message?.messageContextInfo?.messageSecret;
  if (!saved || !pollEncKey || !pollUpdate.vote) {
    console.log(`[wa-demo] ${stamp()} poll tap ignored (no saved poll for id=${targetId})`);
    return true;
  }

  try {
    const bare = (j) => (j ? jidNormalizedUser(j) : "");
    const creators = [...new Set([
      bare(conn.user?.lid),
      bare(conn.user?.id),
      bare(getKeyAuthor(pollUpdate.pollCreationMessageKey, conn.user?.lid ?? "")),
      bare(getKeyAuthor(pollUpdate.pollCreationMessageKey, conn.user?.id ?? "")),
    ].filter(Boolean))];
    const voters = [...new Set([
      bare(message.key?.remoteJid),
      bare(message.key?.remoteJidAlt),
      bare(getKeyAuthor(message.key, conn.user?.lid ?? "")),
      bare(getKeyAuthor(message.key, conn.user?.id ?? "")),
    ].filter(Boolean))];
    let decrypted = null;
    for (const c of creators) {
      for (const v of voters) {
        try {
          decrypted = decryptPollVote(pollUpdate.vote, {
            pollCreatorJid: c,
            pollMsgId: targetId,
            pollEncKey,
            voterJid: v,
          });
          console.log(`[wa-demo] ${stamp()} poll decrypted (creator=${c}, voter=${v})`);
          break;
        } catch {}
      }
      if (decrypted) break;
    }
    if (!decrypted) throw new Error(`poll decrypt failed (creators=${creators.join(",")} voters=${voters.join(",")})`);
    const selectedHash = decrypted?.selectedOptions?.[0];
    const chosen = selectedHash
      ? saved.values.find((v) =>
          crypto.createHash("sha256").update(v).digest().equals(selectedHash)
        )
      : null;

    if (!chosen) {
      console.log(`[wa-demo] ${stamp()} poll tap could not match option hash`);
      return true;
    }

    const started = Date.now();
    console.log(`[wa-demo] ${stamp()} poll tap -> "${chosen}"`);
    const history = pushMessage(jid, "user", chosen);
    const chatStart = Date.now();
    const { reply, options, provider, modelUsed } = await askAgent(history);
    console.log(`[wa-demo] ${stamp()} chat ${Date.now() - chatStart}ms (${provider}/${modelUsed})`);

    await conn.sendMessage(jid, { text: reply });
    pushMessage(jid, "assistant", reply);
    console.log(`[wa-demo] ${stamp()} poll reply sent in ${Date.now() - started}ms`);
    await sendOptionsPoll(conn, jid, options, reply);
  } catch (pollErr) {
    console.warn(
      "[wa-demo]",
      stamp(),
      "poll decrypt failed:",
      pollErr instanceof Error ? pollErr.message : pollErr
    );
  }
  return true;
}

async function handleMessage(conn, message) {
  if (!message?.message || message.key?.fromMe) return;
  const jid = message.key?.remoteJid;
  if (!jid) return;

  const started = Date.now();

  try {
    const handledPoll = await handlePollTap(conn, jid, message);
    if (handledPoll) return;

    const audioMsg = message.message?.audioMessage;
    if (audioMsg) {
      console.log(`[wa-demo] ${stamp()} voice note from ${jid}`);
      const buffer = await downloadMediaMessage(message, "buffer", {});
      const sttStart = Date.now();
      const transcript = await transcribe(buffer);
      console.log(`[wa-demo] ${stamp()} STT ${Date.now() - sttStart}ms: ${preview(transcript)}`);

      const history = pushMessage(jid, "user", transcript);
      const chatStart = Date.now();
      const { reply, options, provider, modelUsed } = await askAgent(history);
      console.log(`[wa-demo] ${stamp()} chat ${Date.now() - chatStart}ms (${provider}/${modelUsed})`);

      await conn.sendMessage(jid, { text: reply });
      pushMessage(jid, "assistant", reply);
      console.log(`[wa-demo] ${stamp()} text reply sent in ${Date.now() - started}ms`);
      await sendOptionsPoll(conn, jid, options, reply);

      try {
        console.log("[wa-demo]", stamp(), "TTS disabled during poll debugging"); } catch (ttsErr) {
        console.warn(
          "[wa-demo]",
          stamp(),
          "TTS failed:",
          ttsErr instanceof Error ? ttsErr.message : ttsErr
        );
      }
      return;
    }

    const text = extractText(message);
    if (!text) {
      console.log(
        `[wa-demo] ${stamp()} ↷ ${jid} ignored (${Object.keys(message.message ?? {}).join(",") || "empty"})`
      );
      return;
    }

    console.log(`[wa-demo] ${stamp()} text from ${jid}: ${preview(text)}`);
    const history = pushMessage(jid, "user", text);
    const chatStart = Date.now();
    const { reply, options, provider, modelUsed } = await askAgent(history);
    console.log(`[wa-demo] ${stamp()} chat ${Date.now() - chatStart}ms (${provider}/${modelUsed})`);

    await conn.sendMessage(jid, { text: reply });
    pushMessage(jid, "assistant", reply);
    console.log(`[wa-demo] ${stamp()} reply sent in ${Date.now() - started}ms`);
    await sendOptionsPoll(conn, jid, options, reply);
  } catch (err) {
    console.error("[wa-demo]", stamp(), "error for", jid, ":", err instanceof Error ? err.message : err);
    try {
      await conn.sendMessage(jid, {
        text: "Sorry, I'm having trouble responding right now. Please try again in a moment.",
      });
    } catch (sendErr) {
      console.error(
        "[wa-demo]",
        stamp(),
        "fallback send failed:",
        sendErr instanceof Error ? sendErr.message : sendErr
      );
    }
  }
}

async function startBot() {
  console.log(`[wa-demo] starting (auth: ${AUTH_DIR})`);
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const conn = makeWASocket({
    auth: state,
    printQRInTerminal: false,
  });

  conn.ev.on("creds.update", saveCreds);

  conn.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log("\nScan this QR code with WhatsApp → Linked Devices:\n");
      qrcode.generate(qr, { small: true }, (code) => console.log(code));
      console.log("QR URL: https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" + encodeURIComponent(qr));
    }
    if (connection === "open") {
      console.log(`[wa-demo] ${stamp()} connected to WhatsApp`);
      return;
    }
    if (connection === "close") {
      const loggedOut =
        lastDisconnect?.error?.output?.statusCode === DisconnectReason.loggedOut;
      console.log(`[wa-demo] ${stamp()} connection closed (loggedOut=${loggedOut})`);
      if (!loggedOut) {
        setTimeout(() => {
          startBot().catch((err) => console.error("[wa-demo] reconnect failed:", err));
        }, 2000);
      }
    }
  });

  conn.ev.on("messages.upsert", async (event) => {
    for (const message of event.messages ?? []) {
      const jid = message.key?.remoteJid;
      const altJid = message.key?.remoteJidAlt;
      if (!isAllowedSender(jid) && !isAllowedSender(altJid)) {
        console.log(`[wa-demo] ignored ${jid}`);
        continue;
      }
      await handleMessage(conn, message);
    }
  });
}

startBot().catch((err) => {
  console.error("[wa-demo] fatal:", err);
  process.exit(1);
});
