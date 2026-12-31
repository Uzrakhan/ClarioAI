"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { DoctorBriefButton } from "@/components/doctor-brief-button";
import { SpeakButton } from "@/components/speak-button";
import { PageHeading } from "@/components/ui";
import { previousReadingsForReport } from "@/lib/biomarker-trends";
import { fetchReportById, removeReport, syncAndListReports } from "@/lib/cloud-vault";
import { buildWhatsAppShareUrl, type AnalyzedReport } from "@/lib/report-store";

export default function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [report, setReport] = useState<AnalyzedReport | null | undefined>(undefined);
  const [allReports, setAllReports] = useState<AnalyzedReport[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([fetchReportById(id), syncAndListReports()]).then(([found, synced]) => {
      if (active) {
        setReport(found);
        setAllReports(synced.reports);
      }
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (report === undefined) {
    return (
      <AppShell>
        <p role="status">Loading report…</p>
      </AppShell>
    );
  }

  if (!report) {
    return (
      <AppShell>
        <PageHeading
          eyebrow="Report not found"
          title="We couldn't find this report"
          description="Sign in if this report was saved to your cloud vault on another device."
          action={<Link href="/upload" className="button button-primary">Analyze a report</Link>}
        />
        <section className="ds-card" style={{ textAlign: "center", padding: 32 }}>
          <Link href="/documents" className="button button-secondary">Back to saved reports</Link>
        </section>
      </AppShell>
    );
  }

  const flagged = report.results.filter((r) => r.flag === "high" || r.flag === "low");
  const prevMap = previousReadingsForReport(report, allReports);

  return (
    <AppShell>
      <PageHeading
        eyebrow={`${report.patientLabel} · ${new Date(report.createdAt).toLocaleDateString()}`}
        title={report.reportTitle}
        description={`${report.fileName} · ${report.results.length} values extracted`}
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <SpeakButton
              text={`${report.summary}. ${report.urgencyNote}`}
              language={report.language}
              className="button button-secondary"
            />
            <DoctorBriefButton report={report} previousMap={prevMap} variant="secondary" />
            <a
              href={buildWhatsAppShareUrl(report.whatsappSummary || report.summary)}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-primary"
            >
              Share on WhatsApp
            </a>
            <Link href="/documents" className="button button-secondary">All reports</Link>
          </div>
        }
      />

      <div className="ds-grid">
        <div className="ds-stack">
          {report.redFlag && (
            <section className="ds-card ds-urgent" role="alert">
              <h2>Urgent medical care recommended</h2>
              <p>Please see a doctor immediately, go to the nearest hospital, or call 112 in India.</p>
            </section>
          )}

          <section className="ds-card">
            <div className="ds-card-head">
              <div>
                <h2>Plain-language summary</h2>
                <p>{flagged.length > 0 ? `${flagged.length} value(s) outside normal range` : "No out-of-range values flagged"}</p>
              </div>
              <span className="ds-tag">{report.language}</span>
            </div>
            <div className="ds-card-body">
              <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.65 }}>{report.summary}</p>
              <p className="ds-nudge">🩺 {report.urgencyNote}</p>
            </div>
          </section>

          <section className="ds-card">
            <div className="ds-card-head">
              <div>
                <h2>All extracted values</h2>
                <p>Values outside the printed reference range appear first</p>
              </div>
            </div>
            <div className="ds-insight">
              {report.results.map((item, idx) => (
                <div key={`${item.testName}-${idx}`} className="ds-insight-row">
                  <div className="ds-insight-main">
                    <b>{item.testName}</b>
                    <span>{item.value}{item.unit ? ` ${item.unit}` : ""}</span>
                    {item.referenceRange && (
                      <span style={{ fontSize: 12, color: "#76847b" }}>Normal: {item.referenceRange}</span>
                    )}
                    {item.flag === "high" || item.flag === "low" ? (
                      <span className={`ds-pill ${item.flag}`}>{item.flag.toUpperCase()}</span>
                    ) : item.flag === "normal" ? (
                      <span className="ds-pill" style={{ background: "#e5f3ea", color: "#1b5e3a" }}>NORMAL</span>
                    ) : null}
                  </div>
                  {item.explanation && <p>{item.explanation}</p>}
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="ds-stack">
          {report.doctorQuestions.length > 0 && (
            <section className="ds-card">
              <div className="ds-card-head">
                <div>
                  <h2>Questions for your doctor</h2>
                  <p>Take these to your appointment</p>
                </div>
              </div>
              <ol className="ds-qs">
                {report.doctorQuestions.map((q) => <li key={q}>{q}</li>)}
              </ol>
            </section>
          )}

          <section className="ds-card ds-card-body">
            <h2 style={{ margin: "0 0 12px", fontSize: 16 }}>Next steps</h2>
            <div style={{ display: "grid", gap: 10 }}>
              <Link
                href={`/chat?prompt=${encodeURIComponent(`Help me understand my ${report.reportTitle}: ${report.summary}`)}`}
                className="button button-primary"
                style={{ justifyContent: "center" }}
              >
                Ask follow-up questions in Chat
              </Link>
              <button
                type="button"
                className="button button-secondary"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  await removeReport(report.id);
                  router.push("/documents");
                }}
              >
                {deleting ? "Deleting…" : "Delete this report"}
              </button>
            </div>
          </section>
        </div>
      </div>

      <p className="ds-fine">
        ClarioAI is a health literacy tool, not a medical service. Always confirm findings with a qualified doctor.
      </p>
    </AppShell>
  );
}
