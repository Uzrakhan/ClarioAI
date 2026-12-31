import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import {
  getGroqConfig,
  streamWithGroq,
  type ClarioImageAttachment,
  type ClarioLang,
  type ClarioMessage,
} from "@/lib/groq-ai";
import { extractPdfTextFromBuffer } from "@/lib/pdf-extract";
import { findMedicinesMentionedInText, formatMedicineGroundingBlock } from "@/lib/medicine-db";
import { redactMedicalPii } from "@/lib/pii-redact";

/**
 * POST /api/chat -> streams plain UTF-8 text powered by Groq.
 * Works for both signed-in users and guest visitors (with sensible rate limits).
 *
 * Server-only env:
 *   GROQ_API_KEY        required
 *   GROQ_TEXT_MODEL     optional (default: openai/gpt-oss-120b)
 *   GROQ_VISION_MODEL   optional (default: qwen/qwen3.8-27b)
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_MESSAGES = 30;
const MAX_TEXT = 6000;
const MAX_FILES = 3;
const MAX_TOTAL_B64 = 6_000_000; // ~4.5 MB of files
const OK_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

// Lightweight per-instance limiter. Replace with Upstash/Redis for multi-instance production limits.
const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs = 10 * 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return true;
  recent.push(now);
  hits.set(key, recent);
  return false;
}

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "guest";
}

async function currentUserId(): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const store = await cookies();
    const supabase = createServerClient(url, key, {
      cookies: { getAll: () => store.getAll(), setAll: () => {} },
    });
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

type InFile = { mime: string; data: string; name?: string };
type InMsg = { role: "user" | "assistant"; content: string; attachments?: InFile[] };

function parseLang(val?: string): ClarioLang {
  if (val === "hinglish" || val === "english" || val === "hindi" || val === "auto") return val;
  return "auto";
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  const rateKey = userId ? `user:${userId}` : `guest:${clientIp(req)}`;
  const maxPerWindow = userId ? 25 : 10;

  if (limited(rateKey, maxPerWindow)) {
    return NextResponse.json(
      {
        error: userId
          ? "Too many requests. Please wait a few minutes."
          : "Free guest limit reached for now. Sign in for higher limits or try again in a few minutes.",
      },
      { status: 429 },
    );
  }

  const { apiKey } = getGroqConfig();
  if (!apiKey) {
    return NextResponse.json(
      { error: "The AI service is not configured yet. Add GROQ_API_KEY in your environment settings." },
      { status: 503 },
    );
  }

  let body: { language?: string; messages?: InMsg[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const msgs = body.messages;
  if (!Array.isArray(msgs) || msgs.length === 0 || msgs.length > MAX_MESSAGES) {
    return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });
  }

  let totalB64 = 0;
  const groqMessages: ClarioMessage[] = [];

  for (const m of msgs) {
    if ((m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" || m.content.length > MAX_TEXT) {
      return NextResponse.json({ error: "Invalid message." }, { status: 400 });
    }
    const files = m.attachments ?? [];
    if (!Array.isArray(files) || files.length > MAX_FILES) {
      return NextResponse.json({ error: "Too many attachments." }, { status: 400 });
    }

    const images: ClarioImageAttachment[] = [];
    const pdfSections: string[] = [];

    for (const f of files) {
      if (!OK_MIME.has(f.mime) || typeof f.data !== "string") {
        return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
      }
      totalB64 += f.data.length;
      if (totalB64 > MAX_TOTAL_B64) {
        return NextResponse.json({ error: "Files are too large." }, { status: 413 });
      }

      if (f.mime === "application/pdf") {
        try {
          const bytes = new Uint8Array(Buffer.from(f.data, "base64"));
          const extracted = await extractPdfTextFromBuffer(bytes);
          if (!extracted.hasText) {
            return NextResponse.json(
              {
                error:
                  "This PDF looks like a scanned photo with no selectable text. Please upload a clear JPG/PNG photo or screenshot of the report pages instead.",
              },
              { status: 422 },
            );
          }
          pdfSections.push(
            `[Attached PDF: ${f.name || "report.pdf"} (${extracted.totalPages} page(s))]\n${redactMedicalPii(extracted.text)}`,
          );
        } catch (err) {
          const code = err instanceof Error ? err.message : "";
          return NextResponse.json(
            {
              error:
                code === "ENCRYPTED_PDF"
                  ? "This PDF is password-protected. Please upload an unlocked PDF or photos of the pages."
                  : "We couldn't read this PDF. Try uploading a clear photo of the report instead.",
            },
            { status: 422 },
          );
        }
      } else {
        images.push({ mime: f.mime, data: f.data, name: f.name });
      }
    }

    const combinedText = [m.content.trim(), ...pdfSections].filter(Boolean).join("\n\n");
    groqMessages.push({
      role: m.role,
      content: combinedText || "Please explain this report in simple words.",
      images: images.length > 0 ? images : undefined,
    });
  }

  // Ground the latest user message with verified Indian medicine facts when Indian brand names are mentioned
  const lastMsg = groqMessages[groqMessages.length - 1];
  if (lastMsg && lastMsg.role === "user") {
    try {
      const matchedMeds = findMedicinesMentionedInText(lastMsg.content, 5);
      const grounding = formatMedicineGroundingBlock(matchedMeds);
      if (grounding) {
        lastMsg.content = `${lastMsg.content}\n\n${grounding}`;
      }
    } catch {
      // Non-fatal: continue with Groq normally if lookup fails
    }
  }

  try {
    const stream = await streamWithGroq({
      language: parseLang(body.language),
      channel: "web",
      messages: groqMessages,
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    console.error("[ClarioAI /api/chat error]", msg);
    if (msg.includes(":429:")) {
      return NextResponse.json(
        { error: "ClarioAI is handling many requests right now. Please wait 15 seconds and tap Try again." },
        { status: 429 },
      );
    }
    if (msg.includes(":413:")) {
      return NextResponse.json(
        { error: "This report is very long for one message. Try uploading 1–2 pages or a clearer photo of the key results page." },
        { status: 413 },
      );
    }
    return NextResponse.json(
      { error: "The AI service is unavailable right now. Please try again." },
      { status: 502 },
    );
  }
}
