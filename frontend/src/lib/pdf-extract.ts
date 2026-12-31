import { extractText } from "unpdf";

// Kept within Groq Free/On-Demand 8,000 TPM budget (leaving room for system prompt + history + output)
const MAX_EXTRACTED_CHARS = 11_000;

export type PdfExtraction = {
  text: string;
  totalPages: number;
  hasText: boolean;
  truncated: boolean;
};

const BOILERPLATE_LINE =
  /^(?:page\s+\d+\s*(?:of\s*\d+)?|end\s+of\s+report|this\s+is\s+an?\s+electronically|printed\s+on|nabl\s+accredited|iso\s+\d+|sample\s+collected\s+at|booked\s+at|barcode|disclaimer\s*:|note\s*:\s*results\s+relate\s+only|clinical\s+correlation|not\s+valid\s+for\s+medico[\s-]*legal|\*{3,}|-{4,}|_{4,})$/i;

/**
 * Compacts noisy multi-page Indian lab PDFs (removing repeated headers/footers/boilerplate)
 * and, if still longer than MAX_EXTRACTED_CHARS, prioritizes lines with clinical values/ranges/findings
 * so multi-page reports never exceed LLM token-per-minute limits.
 */
export function compactMedicalPdfText(raw: string, maxChars = MAX_EXTRACTED_CHARS): { text: string; truncated: boolean } {
  const rawLines = raw
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);

  // Detect lines repeated 3+ times across pages (typical running lab headers/footers)
  const counts = new Map<string, number>();
  for (const line of rawLines) {
    if (line.length > 10) {
      counts.set(line, (counts.get(line) ?? 0) + 1);
    }
  }

  const seenRepeated = new Set<string>();
  const cleanedLines: string[] = [];
  for (const line of rawLines) {
    if (BOILERPLATE_LINE.test(line)) continue;
    if ((counts.get(line) ?? 0) >= 3) {
      if (seenRepeated.has(line)) continue;
      seenRepeated.add(line);
    }
    cleanedLines.push(line);
  }

  const joined = cleanedLines.join("\n").trim();
  if (joined.length <= maxChars) {
    return { text: joined, truncated: false };
  }

  // Prioritize lines with numeric lab values, units, flags, or key clinical headings
  const priorityPattern =
    /\d|high|low|reactive|positive|negative|sensitive|resistant|impression|conclusion|finding|opinion|normal|abnormal|range|mg\/dl|g\/dl|u\/l|iu\/ml|lakh|cumm|hpf|cfu/i;
  const kept: string[] = [];
  let len = 0;

  for (const line of cleanedLines) {
    if (!priorityPattern.test(line) && line.length > 90) continue;
    if (len + line.length + 1 > maxChars - 80) break;
    kept.push(line);
    len += line.length + 1;
  }

  const compact = kept.length >= 5 ? kept.join("\n") : joined.slice(0, maxChars - 80);
  return {
    text: `${compact}\n\n[Long report condensed to key lab values & findings]`,
    truncated: true,
  };
}

/**
 * Extracts selectable text from a PDF buffer in a serverless-safe way (no native binaries).
 * Returns `hasText: false` for scanned/image-only PDFs so callers can prompt for a photo instead.
 */
export async function extractPdfTextFromBuffer(bytes: Uint8Array): Promise<PdfExtraction> {
  if (!bytes || bytes.byteLength === 0) {
    throw new Error("EMPTY_PDF");
  }

  try {
    const result = await extractText(bytes, { mergePages: true });
    const raw = typeof result.text === "string" ? result.text : "";
    const { text, truncated } = compactMedicalPdfText(raw);

    return {
      text,
      totalPages: result.totalPages ?? 1,
      hasText: text.length >= 20,
      truncated,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message.toLowerCase() : "";
    if (message.includes("password") || message.includes("encrypted")) {
      throw new Error("ENCRYPTED_PDF");
    }
    throw new Error("INVALID_PDF");
  }
}
