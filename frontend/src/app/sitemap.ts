import type { MetadataRoute } from "next";
import { LAB_GUIDES } from "@/lib/lab-guides";
import { getPopularIndianMedicines } from "@/lib/medicine-db";
import { SITE_URL } from "@/lib/site-url";

/**
 * Generates sitemap.xml with core public tools, all 8 Indian lab guides,
 * and curated top Indian medicine pages (avoiding scaled thin-page spam on day 1).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const corePages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/chat`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/upload`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/guides`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/medicines`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  const guidePages: MetadataRoute.Sitemap = LAB_GUIDES.map((g) => ({
    url: `${SITE_URL}/guides/${g.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  const popularMedicinePages: MetadataRoute.Sitemap = getPopularIndianMedicines().map((m) => ({
    url: `${SITE_URL}/medicines/${m.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  return [...corePages, ...guidePages, ...popularMedicinePages];
}
