/**
 * Builds the public WhatsApp link from NEXT_PUBLIC_WHATSAPP_NUMBER (digits only, e.g. "919876543210"
 * or Meta's test number "15551234567").
 * Returns null if no real WhatsApp number is configured yet so UI can gracefully route to /chat instead of a dead link.
 */
export function getWhatsAppHref(prefill = "Hi ClarioAI"): string | null {
  const digits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(prefill)}`;
}
