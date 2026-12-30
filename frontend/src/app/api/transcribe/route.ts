import { NextResponse } from "next/server";
import { getGroqConfig, transcribeAudioWithGroq } from "@/lib/groq-ai";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_AUDIO_BYTES = 6 * 1024 * 1024; // 6 MB

const hits = new Map<string, number[]>();
function limited(key: string, max = 12, windowMs = 10 * 60_000) {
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

/**
 * POST /api/transcribe
 * Accepts multipart/form-data with `audio` file and returns { text } using Groq Whisper.
 */
export async function POST(req: Request) {
  if (limited(`audio:${clientIp(req)}`)) {
    return NextResponse.json({ error: "Too many voice recordings. Please wait a few minutes." }, { status: 429 });
  }

  const { apiKey } = getGroqConfig();
  if (!apiKey) {
    return NextResponse.json({ error: "Voice transcription is not configured yet (missing GROQ_API_KEY)." }, { status: 503 });
  }

  try {
    const form = await req.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "No audio recording found." }, { status: 400 });
    }
    if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "Voice recording must be under 6 MB." }, { status: 413 });
    }

    const bytes = new Uint8Array(await audio.arrayBuffer());
    const ext = audio.type.includes("mp4") ? "m4a" : audio.type.includes("ogg") ? "ogg" : "webm";
    const text = await transcribeAudioWithGroq(bytes, audio.type || "audio/webm", `question.${ext}`);
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: "Could not transcribe voice note. Please try speaking again or type your question." }, { status: 502 });
  }
}
