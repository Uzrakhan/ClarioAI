import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { SpeakButton } from "@/components/speak-button";
import { PageHeading } from "@/components/ui";
import { getLabGuideBySlug, LAB_GUIDES } from "@/lib/lab-guides";
import { SITE_URL } from "@/lib/site-url";

export function generateStaticParams() {
  return LAB_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getLabGuideBySlug(slug);
  if (!guide) return { title: "Guide not found | ClarioAI" };
  return {
    title: `${guide.title} | ClarioAI`,
    description: guide.metaDescription,
    keywords: guide.keywords,
    alternates: { canonical: `${SITE_URL}/guides/${guide.slug}` },
    openGraph: {
      title: guide.title,
      description: guide.metaDescription,
      url: `${SITE_URL}/guides/${guide.slug}`,
      type: "article",
    },
  };
}

export default async function LabGuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getLabGuideBySlug(slug);
  if (!guide) notFound();

  const related = LAB_GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 4);

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a,
      },
    })),
  };

  return (
    <AppShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <Link href="/guides" className="ds-back-link">
        ← Back to lab guides
      </Link>

      <PageHeading
        eyebrow={guide.eyebrow}
        title={guide.title}
        description={guide.intro}
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <SpeakButton text={`${guide.hinglishSummary} ${guide.urgentNote}`} language="hinglish" className="button button-secondary" />
            <Link href="/upload" className="button button-primary">
              Upload your report free
            </Link>
          </div>
        }
      />

      <div className="ds-grid">
        <div className="ds-stack">
          <section className="ds-card" style={{ padding: "20px 22px" }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 16 }}>Simple Hinglish Summary</h2>
            <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.7, color: "#122019" }}>
              {guide.hinglishSummary}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/upload" className="button button-primary">
                Apni report upload karein (Free)
              </Link>
              <Link
                href={`/chat?prompt=${encodeURIComponent(guide.chatPrompt)}`}
                className="button button-secondary"
              >
                Ask ClarioAI in Chat
              </Link>
            </div>
          </section>

          <section className="ds-card">
            <div className="ds-card-head">
              <div>
                <h2>Typical Indian Reference Ranges &amp; Meaning</h2>
                <p>Ranges vary slightly between labs - always check the range printed on your report</p>
              </div>
            </div>
            <div className="ds-insight">
              {guide.ranges.map((row) => (
                <div key={row.test} className="ds-insight-row">
                  <div className="ds-insight-main" style={{ flexWrap: "wrap" }}>
                    <b>{row.test}</b>
                    <span className="ds-tag">{row.normalRange}</span>
                  </div>
                  {row.lowMeaning !== "N/A" && (
                    <p style={{ marginTop: 8 }}>
                      <strong>LOW:</strong> {row.lowMeaning}
                    </p>
                  )}
                  <p style={{ marginTop: 6 }}>
                    <strong>HIGH / NOTABLE:</strong> {row.highMeaning}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="ds-card" style={{ padding: "20px 22px" }}>
            <h2 style={{ margin: "0 0 14px", fontSize: 16 }}>Frequently Asked Questions</h2>
            <div style={{ display: "grid", gap: 14 }}>
              {guide.faqs.map((f) => (
                <div key={f.q} style={{ paddingBottom: 12, borderBottom: "1px solid #edf1ec" }}>
                  <h3 style={{ margin: "0 0 6px", fontSize: 14.5, fontWeight: 650, color: "#122019" }}>{f.q}</h3>
                  <p style={{ margin: 0, fontSize: 14, color: "#4d5c53", lineHeight: 1.65 }}>{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="ds-stack">
          <section className="ds-card ds-urgent">
            <h2>When to seek urgent care</h2>
            <p style={{ marginTop: 6 }}>{guide.urgentNote}</p>
          </section>

          <section className="ds-card">
            <div className="ds-card-head">
              <div>
                <h2>Questions to ask your doctor</h2>
                <p>Save these for your appointment</p>
              </div>
            </div>
            <ol className="ds-qs">
              {guide.doctorQuestions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ol>
          </section>

          <section className="ds-card">
            <div className="ds-card-head">
              <div>
                <h2>More Indian lab guides</h2>
                <p>Explore other common tests</p>
              </div>
              <Link href="/guides" className="ds-more">View all</Link>
            </div>
            <ul className="ds-people">
              {related.map((r) => (
                <li key={r.slug}>
                  <Link href={`/guides/${r.slug}`}>
                    <span>
                      <strong>{r.shortTitle}</strong>
                      <small>{r.eyebrow}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <p className="ds-fine">
        This guide is for general health literacy only and is not a medical diagnosis. Always consult a qualified doctor.
      </p>
    </AppShell>
  );
}
