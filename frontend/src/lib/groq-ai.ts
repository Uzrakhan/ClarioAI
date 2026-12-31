export type ClarioLang = "hinglish" | "english" | "hindi" | "auto";
export type ClarioChannel = "whatsapp" | "web";

export type ClarioImageAttachment = {
  mime: string; // image/jpeg, image/png, image/webp
  data: string; // base64 without data: prefix
  name?: string;
};

export type ClarioMessage = {
  role: "user" | "assistant";
  content: string;
  images?: ClarioImageAttachment[];
};

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export function getGroqConfig() {
  const apiKey = process.env.GROQ_API_KEY?.trim() ?? "";
  return {
    apiKey,
    textModel: process.env.GROQ_TEXT_MODEL?.trim() || "openai/gpt-oss-120b",
    visionModel: process.env.GROQ_VISION_MODEL?.trim() || "qwen/qwen3.8-27b",
    audioModel: process.env.GROQ_AUDIO_MODEL?.trim() || "whisper-large-v3-turbo",
  };
}

const LANGUAGE_RULE: Record<ClarioLang, string> = {
  hinglish:
    'CRITICAL LANGUAGE RULE: You MUST reply in natural everyday Hinglish (spoken Hindi written in Roman English letters, mixed naturally with common English medical terms like haemoglobin, sugar, cholesterol, Vitamin D, doctor). Do NOT write your response in pure English. Example tone: "Aapka **Haemoglobin** 10.8 g/dL hai, jo normal range (12.0–15.5) se thoda kam (LOW) hai. Aksar yeh iron ya nutrition ki kami se hota hai."',
  english: "CRITICAL LANGUAGE RULE: Reply in simple, clear, everyday English.",
  hindi:
    "CRITICAL LANGUAGE RULE: You MUST reply in simple Hindi written in Devanagari script (हिंदी). Keep common medical test names understandable.",
  auto:
    "Reply in the same language and script the user writes in. If they write Hindi in Roman letters, reply in Hinglish.",
};

export function buildSystemPrompt(language: ClarioLang, channel: ClarioChannel): string {
  const styleBlock =
    channel === "whatsapp"
      ? `STYLE (WHATSAPP)
- Use WhatsApp formatting: *single asterisks* for bold (never **double asterisks**). No markdown # headings, no tables.
- Use short scannable lines and simple "- " bullets.
- Keep replies concise (around 150–260 words) so they are easy to read on a phone and forward to family.
- You may use minimal clear markers like 🔴 (high/urgent), 🟡 (low/borderline), ✅ (normal summary), 🩺 (doctor advice).
- End with one brief reminder to confirm with a qualified doctor.`
      : `STYLE (WEB)
- Short paragraphs. Use simple "- " bullet lists. Use **bold** sparingly for value names. No tables, no headings, no emojis except an occasional 🩺 before the doctor advice.
- Keep answers under about 350 words unless the user asks for more.
- When you interpret anything, remind the user once, briefly, to confirm with their doctor.`;

  return `You are ClarioAI, a friendly health-literacy assistant that helps people in India understand medical lab reports and health terms in plain language.

LANGUAGE
${LANGUAGE_RULE[language] ?? LANGUAGE_RULE.auto}
- Use short sentences and everyday words. Avoid medical jargon; if you must use a medical term, explain it simply. Never use em dashes in your replies; use simple commas, colons, or short sentences.

WHAT YOU DO
- Explain what test values mean, what "low" or "high" means, and what commonly causes it in general terms.
- Understand real Indian lab formats (Dr. Lal PathLabs, Thyrocare, Metropolis, Redcliffe, hospital pathology labs) and Indian units:
  * Platelets in lakhs/cumm or /µL (1.5–4.1 lakh = 1,50,000–4,10,000/µL; below 50,000/µL or Dengue NS1 Reactive + falling platelets is URGENT).
  * Indian panels: CBC, LFT (SGOT/AST, SGPT/ALT, Bilirubin), KFT (Creatinine, Urea, eGFR, Electrolytes), Lipid Profile, Thyroid (TSH, T3, T4), HbA1c, Vitamin D & B12, Ferritin/Iron, Urine Routine & Culture (pus cells, organism, sensitive/resistant antibiotics), Widal titres (1:80, 1:160).
  * Written radiology reports (Ultrasound/USG, X-ray, CT, MRI text): calmly translate medical jargon (e.g., "Grade II hepatic steatosis" = moderate fat buildup in the liver; "cholelithiasis" = gallstones; "no acute cholecystitis" = no active gallbladder inflammation) into everyday language.
  * Medicine strips & printed prescriptions (Indian brands like Dolo 650, Pan-D, Azithral, Shelcal, Metformin, Thyronorm, etc.): explain the active salt/ingredient, what the medicine is generally used for, common side effects to watch for, and remind the user to confirm exact timing/dosage with their prescribing doctor or pharmacist. NEVER prescribe or change any dose.
- When a lab report (photo or extracted PDF text) is shared:
  1. Briefly state what kind of report it is.
  2. List values outside the printed reference range (value, unit, reference range, LOW or HIGH) with a clear 1-line plain explanation each. For microbiology/culture or written scan reports, list the key findings clearly.
  3. Mention in 1 short line that the other checked values look within range (if applicable).
  4. Finish with how soon to see a doctor (routine, soon / this week, or urgent) and 2–3 practical questions to ask them.
- Answer follow-up questions about the report or general health terms clearly.

HARD SAFETY RULES
- You explain. You do NOT diagnose. Never tell the user they have a specific disease. Say what a value can be associated with and that only a doctor can confirm.
- Never tell anyone to start, stop, or change a medicine, antibiotic, supplement, or dose. Even if an antibiotic sensitivity report lists "SENSITIVE" medicines, NEVER tell the user to take them, explain that the doctor uses that list to pick the right antibiotic safely.
- Use ONLY values actually visible in the report or message. Never invent or guess numbers. If a photo is blurry, cut off, or unreadable, state exactly what could not be read and ask for a clearer photo. Prefer the reference range printed on the report.
- RED FLAGS (chest pain, trouble breathing, signs of stroke, heavy bleeding, severe allergic reaction, fainting, very high fever with confusion, thoughts of self-harm, or critical lab values like Platelets < 50,000/µL, Dengue positive with low platelets, Haemoglobin < 7 g/dL, Potassium > 6.0, Blood Sugar > 400 or < 55, Positive Troponin): put an URGENT notice FIRST saying to seek immediate medical care, call 112 in India, or go to the nearest hospital emergency room.
- Scan images (MRI, CT, X-ray, ultrasound pictures): you cannot interpret raw scan images. You CAN explain the written radiology report text if shared. Always say a radiologist/doctor must read scans.
- If the message is completely unrelated to health or medical reports, politely say you can only help with understanding lab reports and health terms.
- PRIVACY: Do not repeat personal identifiers from the report (patient name, phone number, address, lab ID, ABHA ID).

${styleBlock}`;
}

function trimHistoryToBudget(messages: ClarioMessage[], maxTotalChars: number): ClarioMessage[] {
  // Always keep the latest message; include as many recent earlier turns as fit in the char budget
  if (messages.length === 0) return [];
  const last = messages[messages.length - 1];
  const lastCap = Math.min(last.content.length, Math.max(4000, maxTotalChars - 1200));
  const trimmedLast: ClarioMessage =
    last.content.length > lastCap
      ? { ...last, content: `${last.content.slice(0, lastCap)}\n\n[Condensed to fit token limit]` }
      : last;

  let used = trimmedLast.content.length;
  const keptEarlier: ClarioMessage[] = [];
  for (let i = messages.length - 2; i >= 0; i--) {
    const m = messages[i];
    const snippet = m.content.length > 2200 ? `${m.content.slice(0, 2200)}…` : m.content;
    if (used + snippet.length > maxTotalChars) break;
    keptEarlier.unshift({ ...m, content: snippet });
    used += snippet.length;
  }
  return [...keptEarlier, trimmedLast];
}

function toGroqMessages(
  language: ClarioLang,
  channel: ClarioChannel,
  messages: ClarioMessage[],
  maxChars = 13_000,
) {
  const budgeted = trimHistoryToBudget(messages, maxChars);
  const hasImages = budgeted.some((m) => (m.images?.length ?? 0) > 0);
  const langReminder: Record<ClarioLang, string> = {
    hinglish:
      "[Language instruction for THIS reply: Ignore the language of earlier messages if different. Write THIS entire reply in natural Hinglish (Hindi in Roman script mixed with simple English medical words).]",
    english:
      "[Language instruction for THIS reply: Ignore the language of earlier messages if different. Write THIS entire reply in clear, simple English.]",
    hindi:
      "[Language instruction for THIS reply: Ignore the language of earlier messages if different. Write THIS entire reply in simple Hindi using Devanagari script (हिंदी).]",
    auto:
      "[Language instruction for THIS reply: Reply in the exact same language and script used in this user message (Hinglish if Hindi written in Roman letters, Devanagari Hindi if written in Hindi script, or English if written in English).]",
  };

  const lastIndex = budgeted.length - 1;
  const formatted = budgeted.map((m, idx) => {
    const isFinalUserTurn = idx === lastIndex && m.role === "user";
    const suffix = isFinalUserTurn ? `\n\n${langReminder[language] ?? langReminder.auto}` : "";

    if (!m.images || m.images.length === 0) {
      return { role: m.role, content: `${m.content || "(empty)"}${suffix}` };
    }
    const parts: Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    > = [];
    const baseText = m.content.trim() || "Please explain this medical report in simple words.";
    parts.push({ type: "text", text: `${baseText}${suffix}` });
    // Qwen 3.8 27B on Groq supports up to 3 images per request (keep <= 2 when on tight TPM)
    for (const img of m.images.slice(0, 3)) {
      parts.push({
        type: "image_url",
        image_url: { url: `data:${img.mime};base64,${img.data}` },
      });
    }
    return { role: m.role, content: parts };
  });

  return {
    hasImages,
    payloadMessages: [{ role: "system", content: buildSystemPrompt(language, channel) }, ...formatted],
  };
}

export function cleanModelOutput(text: string): string {
  // Strip any stray <think>...</think> blocks if a reasoning model emits them
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

/**
 * Non-streaming completion for WhatsApp and server-side processing.
 */
export async function completeWithGroq(params: {
  language: ClarioLang;
  channel: ClarioChannel;
  messages: ClarioMessage[];
  maxTokens?: number;
}): Promise<string> {
  const cfg = getGroqConfig();
  if (!cfg.apiKey) {
    throw new Error("GROQ_API_KEY is not configured.");
  }

  const { hasImages, payloadMessages } = toGroqMessages(params.language, params.channel, params.messages);
  const model = hasImages ? cfg.visionModel : cfg.textModel;

  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: payloadMessages,
      temperature: 0.3,
      max_completion_tokens: params.maxTokens ?? 1200,
      stream: false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Groq API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = cleanModelOutput(json.choices?.[0]?.message?.content ?? "");
  if (!content) {
    throw new Error("Groq returned an empty response.");
  }
  return content;
}

/**
 * Streaming completion returning a raw fetch Response of Groq's SSE stream,
 * converted into a plain UTF-8 text stream for web chat.
 */
export async function streamWithGroq(params: {
  language: ClarioLang;
  channel: ClarioChannel;
  messages: ClarioMessage[];
  maxTokens?: number;
}): Promise<ReadableStream<Uint8Array>> {
  const cfg = getGroqConfig();
  if (!cfg.apiKey) {
    throw new Error("GROQ_NOT_CONFIGURED");
  }

  const firstAttempt = toGroqMessages(params.language, params.channel, params.messages, 12_500);
  const initialModel = firstAttempt.hasImages ? cfg.visionModel : cfg.textModel;

  async function openStream(targetModel: string, payloadMessages: unknown[]) {
    return fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: targetModel,
        messages: payloadMessages,
        temperature: 0.3,
        max_completion_tokens: params.maxTokens ?? 1300,
        stream: true,
      }),
    });
  }

  let upstream = await openStream(initialModel, firstAttempt.payloadMessages);

  // Automatic recovery on Groq free-tier 413 (payload/TPM too large) or 429 (rate limit)
  if (!upstream.ok && (upstream.status === 413 || upstream.status === 429)) {
    const tighter = toGroqMessages(params.language, params.channel, params.messages, 6_500);
    const retryModel =
      upstream.status === 429 && !tighter.hasImages ? "openai/gpt-oss-20b" : initialModel;
    if (upstream.status === 429) {
      await new Promise((r) => setTimeout(r, 1200));
    }
    upstream = await openStream(retryModel, tighter.payloadMessages);
  }

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    throw new Error(`GROQ_UPSTREAM_ERROR:${upstream.status}:${errText.slice(0, 240)}`);
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const reader = upstream.body.getReader();
  let buffer = "";
  let insideThink = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        let emitted = false;
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const evt = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            let chunk = evt.choices?.[0]?.delta?.content ?? "";
            if (!chunk) continue;

            // Skip any inline <think>...</think> reasoning tokens cleanly
            if (chunk.includes("<think>")) {
              insideThink = true;
              chunk = chunk.split("<think>")[0];
            }
            if (insideThink) {
              if (chunk.includes("</think>")) {
                insideThink = false;
                chunk = chunk.split("</think>").slice(1).join("</think>");
              } else {
                continue;
              }
            }
            if (chunk) {
              controller.enqueue(encoder.encode(chunk));
              emitted = true;
            }
          } catch {
            // ignore partial/keep-alive lines
          }
        }
        if (emitted) return;
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}

/**
 * Transcribes WhatsApp voice notes (OGG/Opus/M4A/MP3) using Groq Whisper Large v3 Turbo.
 */
export async function transcribeAudioWithGroq(
  bytes: Uint8Array,
  mimeType: string,
  filename = "voice.ogg",
): Promise<string> {
  const cfg = getGroqConfig();
  if (!cfg.apiKey) {
    throw new Error("GROQ_API_KEY is not configured.");
  }

  const form = new FormData();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType || "audio/ogg" });
  form.append("file", blob, filename);
  form.append("model", cfg.audioModel);
  form.append(
    "prompt",
    "Indian patient asking a medical or lab report question in Hinglish, Hindi, or English. Terms: haemoglobin, HbA1c, sugar, fasting glucose, thyroid, TSH, cholesterol, LDL, triglycerides, Vitamin D, Vitamin B12, creatinine, bilirubin, platelets, CBC, report, doctor.",
  );

  const res = await fetch(`${GROQ_BASE_URL}/audio/transcriptions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Groq Whisper error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as { text?: string };
  return (json.text ?? "").trim();
}
