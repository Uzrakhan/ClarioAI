import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { SpeakButton } from "@/components/speak-button";
import { PageHeading } from "@/components/ui";
import { findSubstitutesBySalt, getMedicineBySlug } from "@/lib/medicine-db";
import { buildWhatsAppShareUrl } from "@/lib/report-store";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const med = getMedicineBySlug(slug);
  if (!med) return { title: "Medicine not found | ClarioAI" };
  return {
    title: `${med.name} — Salt, Uses & Side Effects | ClarioAI`,
    description: `${med.name} contains ${med.composition}. Learn general uses, common side effects, and same-salt Indian brands in Hinglish, Hindi, or English.`,
  };
}

export default async function MedicineDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const med = getMedicineBySlug(slug);
  if (!med) notFound();

  const substitutes = findSubstitutesBySalt(med, 8);
  const summaryForShare = `*${med.name}*\nSalt: ${med.composition}\nUses: ${med.uses || "See doctor"}\nCommon side effects: ${med.sideEffects || "Check with pharmacist"}`;
  const speakText = `${med.name}. Active composition is ${med.composition}. General uses: ${med.uses}. Common side effects to watch for: ${med.sideEffects}. Always confirm exact dose and timing with your doctor.`;

  return (
    <AppShell>
      <PageHeading
        eyebrow="Verified Indian medicine reference"
        title={med.name}
        description={`Active salt composition: ${med.composition}`}
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <SpeakButton text={speakText} language="english" className="button button-secondary" />
            <a
              href={buildWhatsAppShareUrl(summaryForShare)}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-secondary"
            >
              Share on WhatsApp
            </a>
            <Link href="/medicines" className="button button-secondary">
              All medicines
            </Link>
          </div>
        }
      />

      <div className="ds-grid">
        <div className="ds-stack">
          <section className="ds-card" style={{ padding: "20px 22px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 16 }}>Salt composition &amp; general uses</h2>
              <span className="ds-tag">Indian Drug Reference</span>
            </div>

            <div style={{ display: "grid", gap: 14, fontSize: 14.5, lineHeight: 1.65 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 650, textTransform: "uppercase", color: "#6b786f", letterSpacing: "0.04em" }}>
                  Active Ingredient (Salt)
                </div>
                <div style={{ marginTop: 4, fontSize: 16, fontWeight: 650, color: "#173d32" }}>
                  {med.composition}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 650, textTransform: "uppercase", color: "#6b786f", letterSpacing: "0.04em" }}>
                  General Therapeutic Uses
                </div>
                <p style={{ margin: "4px 0 0", color: "#1c2a23" }}>
                  {med.uses || "Consult your doctor or pharmacist for specific indications."}
                </p>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 650, textTransform: "uppercase", color: "#6b786f", letterSpacing: "0.04em" }}>
                  Common Side Effects to Watch For
                </div>
                <p style={{ margin: "4px 0 0", color: "#4d5c53" }}>
                  {med.sideEffects || "Side effects vary per person. Contact your doctor if you notice any unusual reaction."}
                </p>
              </div>

              <p className="ds-nudge" style={{ marginTop: 4 }}>
                🩺 Never start, stop, or change the dose of {med.name} on your own. Always confirm timing (before/after
                food), course duration, and allergies with your prescribing doctor.
              </p>
            </div>
          </section>

          {substitutes.length > 0 && (
            <section className="ds-card">
              <div className="ds-card-head">
                <div>
                  <h2>Other Indian brands with the same salt</h2>
                  <p>Brands containing {med.composition} — always verify with your pharmacist before substituting</p>
                </div>
              </div>
              <ul className="ds-people">
                {substitutes.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/medicines/${s.slug}`}>
                      <span className="ds-avatar" aria-hidden="true">RX</span>
                      <span>
                        <strong>{s.name}</strong>
                        <small>{s.composition}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="ds-stack">
          <section className="ds-card" style={{ padding: "20px 22px", display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Need this explained in Hinglish or हिंदी?</h2>
            <p style={{ margin: 0, fontSize: 14, color: "#58685f", lineHeight: 1.6 }}>
              Ask ClarioAI in plain language about food timing, common precautions, or questions to ask your doctor.
            </p>
            <Link
              href={`/chat?prompt=${encodeURIComponent(`Explain ${med.name} (${med.composition}) in simple Hinglish: what is it generally used for, common side effects, and 3 questions I should ask my doctor.`)}`}
              className="button button-primary"
              style={{ justifyContent: "center" }}
            >
              Explain in Hinglish (AI Chat)
            </Link>
            <Link
              href={`/chat?prompt=${encodeURIComponent(`${med.name} (${med.composition}) के बारे में सरल हिंदी में समझाइए: यह सामान्यतः किस काम आती है और डॉक्टर से क्या पूछना चाहिए?`)}`}
              className="button button-secondary"
              style={{ justifyContent: "center" }}
            >
              हिंदी में समझें (AI Chat)
            </Link>
          </section>

          <section className="ds-card ds-urgent">
            <h2>Allergic reaction warning</h2>
            <p style={{ marginTop: 6 }}>
              If you experience sudden swelling of lips/face, severe rash, dizziness, or trouble breathing after taking
              any medicine, seek emergency care immediately or call 112 in India.
            </p>
          </section>
        </div>
      </div>

      <p className="ds-fine">
        ClarioAI provides medicine reference information for health literacy only and never prescribes medication.
      </p>
    </AppShell>
  );
}
