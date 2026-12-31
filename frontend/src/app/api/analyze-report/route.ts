import { NextResponse } from "next/server";
import { cleanModelOutput, getGroqConfig } from "@/lib/groq-ai";
import { applyMedicalGuardrails } from "@/lib/medical-guardrails";
import { findMedicinesMentionedInText, formatMedicineGroundingBlock } from "@/lib/medicine-db";
import { extractPdfTextFromBuffer } from "@/lib/pdf-extract";
import { redactMedicalPii } from "@/lib/pii-redact";
import type { AnalyzedReport, AnalyzedResultItem, ReportLanguage } from "@/lib/report-store";

export const runtime = "nodejs";
export const maxDuration = 60;

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const MAX_B64_LENGTH = 6_000_000;
const OK_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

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

const LANG_INSTRUCTION: Record<ReportLanguage, string> = {
  hinglish: "STRICT LANGUAGE RULE: Write EVERY text field, summary, urgencyNote, EVERY single item's explanation, EVERY doctorQuestion, and whatsappSummary, in natural everyday Hinglish (Hindi written in Roman letters mixed with common English medical terms). Never leave item explanations or doctor questions in pure English.",
  english: "STRICT LANGUAGE RULE: Write EVERY text field, summary, urgencyNote, EVERY item's explanation, EVERY doctorQuestion, and whatsappSummary, in clear, simple everyday English.",
  hindi: "STRICT LANGUAGE RULE: Write EVERY text field, summary, urgencyNote, EVERY item's explanation, EVERY doctorQuestion, and whatsappSummary, in simple Hindi (Devanagari script) keeping common medical test names clear.",
};

function structuredPrompt(language: ReportLanguage): string {
  return `You are ClarioAI, an Indian medical-report health literacy assistant.
Analyze the provided lab report (extracted PDF text or photo) and return ONLY a valid JSON object matching this exact schema:

{
  "reportTitle": "Short descriptive title e.g. Complete Blood Count & Sugar",
  "summary": "2-3 short plain-language sentences summarizing what this report checks and the main takeaway.",
  "urgency": "routine" | "soon" | "urgent",
  "urgencyNote": "One clear sentence telling the user when to see a doctor (for critical values, tell them to seek urgent medical care or call 112 in India).",
  "redFlag": false,
  "results": [
    {
      "testName": "Exact test name from the report",
      "value": "Exact value printed on the report",
      "unit": "Unit or empty string",
      "referenceRange": "Printed reference range or empty string",
      "flag": "low" | "normal" | "high" | "unknown",
      "explanation": "1 short plain-language sentence explaining what this test measures and what this result means."
    }
  ],
  "doctorQuestions": [
    "Practical question 1 to ask the doctor",
    "Practical question 2 to ask the doctor",
    "Practical question 3 to ask the doctor"
  ],
  "whatsappSummary": "Short, clean WhatsApp-ready summary (using *single asterisks* for bold, simple bullets, max 900 chars) suitable for forwarding to family."
}

RULES:
- ${LANG_INSTRUCTION[language]}
- Understand Indian lab report formats (Dr. Lal PathLabs, Thyrocare, Metropolis, Redcliffe, hospital pathology, microbiology/culture, Widal titres, and written USG/X-ray/CT/MRI radiology reports) and Indian units (e.g. platelets in lakh/cumm or /µL, SGOT/SGPT, HbA1c, Dengue NS1).
- For written radiology/ultrasound reports (where there are no lab numbers), extract each key organ/impression finding as an item in "results" (testName = organ/finding e.g. "Liver", value = short finding e.g. "Grade II fatty liver (15.8 cm)", flag = "high" if notable finding or "normal" if unremarkable, explanation = calm plain-language translation of the medical jargon).
- For microbiology/antibiotic sensitivity reports, extract organism, colony count, and key culture findings, NEVER tell the user to take any antibiotic themselves (explain the doctor uses the sensitivity list to choose safe treatment).
- NEVER diagnose a disease definitively (avoid words like "confirm hota hai" / "confirms disease" / "aapko diabetes hai") and NEVER tell the user to start/stop/change medicines or dosages. Always phrase findings as "ishara kar sakta hai" / "may point toward" / "only a doctor can confirm".
- ONLY extract values/findings actually visible in the report. NEVER invent or guess numbers.
- Put abnormal/notable findings ("high" or "low") FIRST in the results array, followed by key normal values (up to 16 total results).
- Set "redFlag": true and "urgency": "urgent" for potentially critical values (e.g. Hb < 7 g/dL, platelets < 50,000/µL or < 0.5 lakh, Dengue positive with platelets < 1 lakh, potassium > 6.0, blood sugar > 400 or < 55, creatinine > 4.0, total bilirubin > 10, positive troponin).
- Do NOT include patient names, phone numbers, addresses, or lab IDs anywhere in the JSON.
- Output strict JSON only, with no markdown code fences or extra text.`;
}

function medicinePrompt(language: ReportLanguage): string {
  return `You are ClarioAI, an Indian health-literacy assistant helping patients understand medicine strips and printed prescriptions in plain language.
Analyze the provided medicine strip photo or prescription text and return ONLY a valid JSON object matching this exact schema:

{
  "reportTitle": "Short descriptive title e.g. Medicine & Prescription Guide",
  "summary": "2-3 short plain-language sentences summarizing what this set of medicines is generally used for and reminding the patient to follow their doctor's prescribed dose.",
  "urgency": "routine" | "soon" | "urgent",
  "urgencyNote": "One clear sentence reminding the user to confirm exact timing, duration, and interactions with their prescribing doctor or pharmacist.",
  "redFlag": false,
  "results": [
    {
      "testName": "Medicine brand name + active salt/composition (e.g. Pan-D - Pantoprazole + Domperidone)",
      "value": "Strength or form if visible (e.g. 40 mg capsule)",
      "unit": "",
      "referenceRange": "General category (e.g. Acidity / Antibiotic / Fever & pain)",
      "flag": "high" | "normal",
      "explanation": "1-2 short plain sentences explaining what this medicine generally does, common timing/side effects to watch for, and if prescription-only antibiotic."
    }
  ],
  "doctorQuestions": [
    "Practical question 1 to confirm with the doctor or pharmacist",
    "Practical question 2 about timing (before/after food) or duration",
    "Practical question 3 about side effects or interactions"
  ],
  "whatsappSummary": "Short, clean WhatsApp-ready summary (using *single asterisks* for bold, simple bullets, max 900 chars) suitable for sharing with family."
}

RULES:
- ${LANG_INSTRUCTION[language]}
- Use "flag": "high" ONLY for prescription-only caution items (such as antibiotics that require completing the full prescribed course, steroids, blood thinners, or medicines needing special caution) and "flag": "normal" for routine supportive medicines.
- NEVER tell the user to start, stop, or change any dose or take a medicine without a doctor's prescription.
- ONLY list medicines actually visible in the photo or text. If handwritten text is illegible, say so honestly instead of guessing.
- Do NOT include patient names, phone numbers, addresses, or clinic IDs anywhere in the JSON.
- Output strict JSON only, with no markdown code fences or extra text.`;
}

function normalizeFlag(val: unknown): AnalyzedResultItem["flag"] {
  const s = String(val ?? "").toLowerCase().trim();
  if (s === "low" || s === "high" || s === "normal") return s;
  return "unknown";
}

function normalizeUrgency(val: unknown): AnalyzedReport["urgency"] {
  const s = String(val ?? "").toLowerCase().trim();
  if (s === "urgent" || s === "soon") return s;
  return "routine";
}

export async function POST(req: Request) {
  if (limited(`analyze:${clientIp(req)}`)) {
    return NextResponse.json({ error: "Too many report analyses. Please wait a few minutes." }, { status: 429 });
  }

  const cfg = getGroqConfig();
  if (!cfg.apiKey) {
    return NextResponse.json({ error: "AI service is not configured yet (missing GROQ_API_KEY)." }, { status: 503 });
  }

  let body: {
    mode?: string;
    language?: string;
    fileName?: string;
    mime?: string;
    data?: string;
    sampleText?: string;
    patientLabel?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const mode = body.mode === "medicine" ? "medicine" : "lab";
  const language: ReportLanguage =
    body.language === "english" || body.language === "hindi" ? body.language : "hinglish";
  const fileName = (body.fileName || (mode === "medicine" ? "prescription.jpg" : "lab-report.pdf")).slice(0, 120);
  const patientLabel = (body.patientLabel || "Self").slice(0, 60);

  let model = cfg.textModel;
  let userContent: unknown;
  let fileKind: "PDF" | "IMG" = "PDF";

  if (typeof body.sampleText === "string" && body.sampleText.trim().length > 20) {
    const cleanText = redactMedicalPii(body.sampleText.slice(0, 15_000));
    const grounding =
      mode === "medicine"
        ? formatMedicineGroundingBlock(findMedicinesMentionedInText(cleanText, 6))
        : "";
    userContent =
      mode === "medicine"
        ? `Explain these medicines from the prescription:\n\n${cleanText}${grounding ? `\n\n${grounding}` : ""}`
        : `Analyze this lab report text:\n\n${cleanText}`;
  } else {
    const mime = (body.mime ?? "").toLowerCase();
    const data = body.data ?? "";
    if (!OK_MIME.has(mime) || typeof data !== "string" || !data) {
      return NextResponse.json({ error: "Please upload a PDF, JPG, PNG, or WebP file." }, { status: 400 });
    }
    if (data.length > MAX_B64_LENGTH) {
      return NextResponse.json({ error: "File is too large. Please keep it under 4.5 MB." }, { status: 413 });
    }

    if (mime === "application/pdf") {
      fileKind = "PDF";
      try {
        const bytes = new Uint8Array(Buffer.from(data, "base64"));
        const extracted = await extractPdfTextFromBuffer(bytes);
        if (!extracted.hasText) {
          return NextResponse.json(
            {
              error:
                "This PDF looks like a scanned image without selectable text. Please take a clear phone photo or screenshot of the pages and upload it as JPG/PNG.",
            },
            { status: 422 },
          );
        }
        const safeText = redactMedicalPii(extracted.text);
        const grounding =
          mode === "medicine"
            ? formatMedicineGroundingBlock(findMedicinesMentionedInText(safeText, 6))
            : "";
        userContent =
          mode === "medicine"
            ? `Explain the medicines in this prescription PDF (${extracted.totalPages} page(s)):\n\n${safeText}${grounding ? `\n\n${grounding}` : ""}`
            : `Analyze this PDF lab report (${extracted.totalPages} page(s)):\n\n${safeText}`;
      } catch (err) {
        const code = err instanceof Error ? err.message : "";
        return NextResponse.json(
          {
            error:
              code === "ENCRYPTED_PDF"
                ? "This PDF is password-protected. Please unlock it or upload photos of the pages."
                : "Could not read this PDF. Try uploading a clear photo instead.",
          },
          { status: 422 },
        );
      }
    } else {
      fileKind = "IMG";
      model = cfg.visionModel;
      userContent = [
        {
          type: "text",
          text:
            mode === "medicine"
              ? "Read the medicine names, active ingredients/composition, and strengths visible in this medicine strip or prescription photo and return the JSON."
              : "Read every visible test value, unit, and reference range in this lab report photo and return the JSON.",
        },
        { type: "image_url", image_url: { url: `data:${mime};base64,${data}` } },
      ];
    }
  }

  const systemInstruction = mode === "medicine" ? medicinePrompt(language) : structuredPrompt(language);

  async function callGroqAnalysis(targetModel: string, useJsonMode: boolean, contentOverride?: unknown) {
    return fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: targetModel,
        temperature: 0.2,
        max_completion_tokens: 2400,
        ...(useJsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: contentOverride ?? userContent },
        ],
      }),
    }).catch(() => null);
  }

  let upstream = await callGroqAnalysis(model, true);

  // If strict json_object validation fails (400), payload exceeds free-tier TPM (413), or rate-limited (429), retry cleanly
  if (upstream && (upstream.status === 400 || upstream.status === 413 || upstream.status === 429)) {
    const fallbackModel =
      upstream.status === 429 && fileKind !== "IMG" ? "openai/gpt-oss-20b" : model;
    const tighterContent =
      upstream.status === 413 && typeof userContent === "string"
        ? `${userContent.slice(0, 6_500)}\n\n[Condensed to fit token limit]`
        : userContent;
    if (upstream.status === 429) {
      await new Promise((r) => setTimeout(r, 1500));
    }
    upstream = await callGroqAnalysis(fallbackModel, upstream.status !== 400, tighterContent);
  }

  if (!upstream || !upstream.ok) {
    const errSnippet = upstream ? await upstream.text().catch(() => "") : "";
    console.error("[ClarioAI analyze-report upstream error]", upstream?.status, errSnippet.slice(0, 240));
    if (upstream?.status === 429) {
      return NextResponse.json(
        { error: "AI service is busy right now. Please wait 15 seconds and try again." },
        { status: 429 },
      );
    }
    if (upstream?.status === 413) {
      return NextResponse.json(
        { error: "This report is very long to analyze all at once. Try uploading a photo of the key pages." },
        { status: 413 },
      );
    }
    return NextResponse.json({ error: "Could not analyze the report right now. Please try again." }, { status: 502 });
  }

  const json = (await upstream.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const rawText = cleanModelOutput(json.choices?.[0]?.message?.content ?? "");
  const jsonStart = rawText.indexOf("{");
  const jsonEnd = rawText.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd === -1) {
    return NextResponse.json({ error: "Could not parse the report cleanly. Please try again or use Chat." }, { status: 502 });
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText.slice(jsonStart, jsonEnd + 1)) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Could not parse the report cleanly. Please try again." }, { status: 502 });
  }

  const rawResults = Array.isArray(parsed.results) ? parsed.results : [];
  const results: AnalyzedResultItem[] = rawResults
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const value = String(item.value ?? "").trim();
      const rawUnit = String(item.unit ?? "").trim();
      // Avoid duplicate units like "4.6 mg/dL mg/dL" when value already includes the unit
      const unit = rawUnit && value.toLowerCase().includes(rawUnit.toLowerCase()) ? "" : rawUnit;
      return {
        testName: String(item.testName ?? item.test_name ?? "Test").trim(),
        value,
        unit,
        referenceRange: String(item.referenceRange ?? item.reference_range ?? "").trim(),
        flag: normalizeFlag(item.flag),
        explanation: String(item.explanation ?? "").trim(),
      };
    })
    .filter((r) => r.testName && r.value);

  // Ensure abnormal values are always shown first
  results.sort((a, b) => {
    const score = (f: AnalyzedResultItem["flag"]) => (f === "high" || f === "low" ? 0 : f === "normal" ? 1 : 2);
    return score(a.flag) - score(b.flag);
  });

  const doctorQuestions = Array.isArray(parsed.doctorQuestions)
    ? parsed.doctorQuestions.map((q) => String(q).trim()).filter(Boolean).slice(0, 5)
    : [];

  const report: AnalyzedReport = {
    id: `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    fileName,
    fileKind,
    language,
    patientLabel,
    reportTitle: String(parsed.reportTitle ?? "Lab Report Summary").trim(),
    summary: String(parsed.summary ?? "").trim(),
    urgency: normalizeUrgency(parsed.urgency),
    urgencyNote: String(parsed.urgencyNote ?? "Please share this report with a qualified doctor.").trim(),
    redFlag: Boolean(parsed.redFlag),
    results,
    doctorQuestions,
    whatsappSummary: String(parsed.whatsappSummary ?? parsed.summary ?? "").trim(),
  };

  const { report: safeReport } = applyMedicalGuardrails(report);
  return NextResponse.json(safeReport);
}
