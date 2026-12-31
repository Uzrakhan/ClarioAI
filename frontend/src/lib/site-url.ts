/**
 * Canonical public site URL used across sitemap.xml, robots.txt, OpenGraph, and JSON-LD.
 * Set NEXT_PUBLIC_SITE_URL (e.g. https://clarioai.in) when connecting a custom domain.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://clarioai-jade.vercel.app"
).replace(/\/+$/, "");
