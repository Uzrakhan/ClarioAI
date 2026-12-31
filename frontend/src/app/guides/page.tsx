import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/ui";
import { LAB_GUIDES } from "@/lib/lab-guides";
import { SITE_URL } from "@/lib/site-url";

export const metadata: Metadata = {
  title: "Indian Lab Report Guides — CBC, Thyroid, Sugar, LFT & Ultrasound in Hinglish | ClarioAI",
  description:
    "Free plain-language guides to understand Indian lab reports: CBC, HbA1c & fasting sugar, Thyroid TSH, LFT (SGOT/SGPT), Vitamin D/B12, Dengue platelets, Ultrasound fatty liver, and Urine Culture.",
  alternates: { canonical: `${SITE_URL}/guides` },
};

export default function GuidesIndexPage() {
  return (
    <AppShell>
      <PageHeading
        eyebrow="Free Indian lab guides"
        title="Lab & scan reports, explained simply"
        description="Plain Hinglish & English guides to common Indian blood tests, microbiology reports, and written ultrasound findings — or upload your own report for an instant free breakdown."
        action={
          <Link href="/upload" className="button button-primary">
            Upload your report free
          </Link>
        }
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 14,
        }}
      >
        {LAB_GUIDES.map((g) => (
          <article
            key={g.slug}
            className="ds-card"
            style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: 10 }}
          >
            <span className="ds-tag" style={{ alignSelf: "flex-start" }}>{g.eyebrow}</span>
            <h2 style={{ margin: 0, fontSize: 17, lineHeight: 1.3 }}>
              <Link href={`/guides/${g.slug}`} style={{ textDecoration: "none", color: "#122019" }}>
                {g.shortTitle}
              </Link>
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: "#4d5c53", lineHeight: 1.6 }}>
              {g.hinglishSummary}
            </p>
            <div style={{ marginTop: "auto", paddingTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href={`/guides/${g.slug}`} className="button button-secondary" style={{ fontSize: 13 }}>
                Read guide →
              </Link>
              <Link href="/upload" className="button button-primary" style={{ fontSize: 13 }}>
                Check my report
              </Link>
            </div>
          </article>
        ))}
      </div>

      <section className="ds-card" style={{ marginTop: 22, padding: "22px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>Looking up a medicine or prescription?</h2>
          <p style={{ margin: 0, fontSize: 14, color: "#56675e" }}>
            Search 11,500+ Indian medicines by brand name or salt composition with verified uses and side effects.
          </p>
        </div>
        <Link href="/medicines" className="button button-primary">
          Open Indian Medicine Lookup
        </Link>
      </section>
    </AppShell>
  );
}
