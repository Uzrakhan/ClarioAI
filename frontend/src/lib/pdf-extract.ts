import { extractText } from "unpdf";

const MAX_EXTRACTED_CHARS = 24_000;

export type PdfExtraction = {
  text: string;
  totalPages: number;
  hasText: boolean;
  truncated: boolean;
};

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
    const cleaned = raw
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const truncated = cleaned.length > MAX_EXTRACTED_CHARS;
    const text = truncated ? `${cleaned.slice(0, MAX_EXTRACTED_CHARS)}\n\n[Report text truncated due to length]` : cleaned;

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
