/**
 * Strips common Indian personal identifiers (PII) from medical report text before sending to an LLM,
 * while keeping lab test names, values, units, and reference ranges intact.
 */
export function redactMedicalPii(text: string): string {
  if (!text) return text;
  let out = text;

  // Emails
  out = out.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]");

  // Explicit header lines containing patient name, phone, address, or IDs
  out = out.replace(
    /^([ \t]*(?:patient\s*name|name\s*of\s*patient|address|mobile|phone|tel|contact\s*no|abha\s*no|abha\s*id|aadhaar|uhid|mrn|accession\s*no|patient\s*id|ref\.?\s*doctor|referred\s*by)\s*[:\-]\s*).+$/gim,
    "$1[REDACTED]",
  );

  // 14-digit ABHA numbers (e.g. 12-3456-7890-1234)
  out = out.replace(/\b\d{2}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, "[REDACTED_ID]");

  // 12-digit Aadhaar-like numbers (e.g. 1234 5678 9012)
  out = out.replace(/\b\d{4}[-\s]\d{4}[-\s]\d{4}\b/g, "[REDACTED_ID]");

  // Indian mobile numbers (+91 98765 43210, 9876543210)
  out = out.replace(/(?:\+91[\s-]?|(?<!\d)0?)([6-9]\d{4}[\s-]?\d{5})(?!\d)/g, "[REDACTED_PHONE]");

  return out;
}
