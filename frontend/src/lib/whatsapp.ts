import crypto from "node:crypto";

const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION?.trim() || "v22.0";
const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_WHATSAPP_TEXT = 3900; // Meta limit is 4096 chars

export function getWhatsAppConfig() {
  return {
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? "",
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? "",
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN?.trim() ?? "",
    appSecret: process.env.WHATSAPP_APP_SECRET?.trim() ?? "",
  };
}

/**
 * Verifies Meta's `X-Hub-Signature-256` HMAC-SHA256 webhook signature using timing-safe comparison.
 */
export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): boolean {
  if (!appSecret) return true; // Only bypassed if app secret is not configured in dev
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const expected = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  const provided = signatureHeader.slice("sha256=".length).trim();

  if (expected.length !== provided.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(provided, "hex"));
  } catch {
    return false;
  }
}

async function graphPost(payload: Record<string, unknown>) {
  const { accessToken, phoneNumberId } = getWhatsAppConfig();
  if (!accessToken || !phoneNumberId) {
    throw new Error("WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing.");
  }

  const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      ...payload,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`WhatsApp send failed (${res.status}): ${errText.slice(0, 300)}`);
  }

  return res.json();
}

export async function markMessageRead(messageId: string) {
  try {
    await graphPost({ status: "read", message_id: messageId });
  } catch {
    // Non-fatal: do not block replying if read receipt fails
  }
}

export async function sendReaction(to: string, messageId: string, emoji: string) {
  try {
    await graphPost({
      recipient_type: "individual",
      to,
      type: "reaction",
      reaction: { message_id: messageId, emoji },
    });
  } catch {
    // Non-fatal
  }
}

export function splitWhatsAppText(text: string, limit = MAX_WHATSAPP_TEXT): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= limit) return [trimmed];

  const chunks: string[] = [];
  let remaining = trimmed;

  while (remaining.length > limit) {
    let cut = remaining.lastIndexOf("\n\n", limit);
    if (cut < limit * 0.4) cut = remaining.lastIndexOf("\n", limit);
    if (cut < limit * 0.4) cut = remaining.lastIndexOf(" ", limit);
    if (cut <= 0) cut = limit;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

export async function sendWhatsAppText(to: string, body: string) {
  const chunks = splitWhatsAppText(body);
  for (const chunk of chunks) {
    await graphPost({
      recipient_type: "individual",
      to,
      type: "text",
      text: {
        preview_url: false,
        body: chunk,
      },
    });
  }
}

export async function sendLanguagePicker(to: string, bodyText?: string) {
  await graphPost({
    recipient_type: "individual",
    to,
    type: "interactive",
    interactive: {
      type: "button",
      body: {
        text:
          bodyText ??
          "Namaste! 👋 Welcome to *ClarioAI*.\n\nSend a *photo* or *PDF* of any lab report, or ask by *voice note* or text. I explain your numbers in plain language (never a diagnosis).\n\nWhich language do you prefer?",
      },
      footer: {
        text: "You can type 'language' anytime to switch.",
      },
      action: {
        buttons: [
          { type: "reply", reply: { id: "lang_hinglish", title: "Hinglish" } },
          { type: "reply", reply: { id: "lang_hindi", title: "हिंदी (Hindi)" } },
          { type: "reply", reply: { id: "lang_english", title: "English" } },
        ],
      },
    },
  });
}

export type DownloadedMedia = {
  bytes: Uint8Array;
  mimeType: string;
};

/**
 * Downloads media sent by a WhatsApp user via Meta's 2-step Graph API flow.
 */
export async function downloadWhatsAppMedia(mediaId: string): Promise<DownloadedMedia> {
  const { accessToken } = getWhatsAppConfig();
  if (!accessToken) {
    throw new Error("WHATSAPP_ACCESS_TOKEN is missing.");
  }

  const metaRes = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!metaRes.ok) {
    throw new Error(`Could not fetch WhatsApp media metadata (${metaRes.status}).`);
  }

  const meta = (await metaRes.json()) as {
    url?: string;
    mime_type?: string;
    file_size?: number;
  };

  if (!meta.url) {
    throw new Error("WhatsApp media response did not include a download URL.");
  }
  if (typeof meta.file_size === "number" && meta.file_size > MAX_MEDIA_BYTES) {
    throw new Error("MEDIA_TOO_LARGE");
  }

  const fileRes = await fetch(meta.url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!fileRes.ok) {
    throw new Error(`Could not download WhatsApp media binary (${fileRes.status}).`);
  }

  const arrayBuffer = await fileRes.arrayBuffer();
  if (arrayBuffer.byteLength > MAX_MEDIA_BYTES) {
    throw new Error("MEDIA_TOO_LARGE");
  }

  return {
    bytes: new Uint8Array(arrayBuffer),
    mimeType: meta.mime_type || fileRes.headers.get("content-type") || "application/octet-stream",
  };
}

export type IncomingWhatsAppMessage = {
  id: string;
  from: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  image?: { id: string; mime_type?: string; caption?: string };
  document?: { id: string; mime_type?: string; filename?: string; caption?: string };
  audio?: { id: string; mime_type?: string; voice?: boolean };
  interactive?: {
    type?: string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string };
  };
};

export type WebhookPayload = {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: {
        messages?: IncomingWhatsAppMessage[];
      };
    }>;
  }>;
};

export function extractIncomingMessages(payload: WebhookPayload): IncomingWhatsAppMessage[] {
  const out: IncomingWhatsAppMessage[] = [];
  if (payload?.object !== "whatsapp_business_account") return out;
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field && change.field !== "messages") continue;
      for (const msg of change.value?.messages ?? []) {
        if (msg?.id && msg?.from) out.push(msg);
      }
    }
  }
  return out;
}
