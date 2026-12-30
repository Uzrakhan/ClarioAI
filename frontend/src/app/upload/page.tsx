"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Icon } from "@/components/icon";
import { PageHeading } from "@/components/ui";
import {
  buildWhatsAppShareUrl,
  SAMPLE_REPORT_TEXT,
  saveAnalyzedReport,
  type AnalyzedReport,
  type ReportLanguage,
} from "@/lib/report-store";

const MAX_PDF_BYTES = 4 * 1024 * 1024;
const LANGS: { id: ReportLanguage; label: string }[] = [
  { id: "hinglish", label: "Hinglish" },
  { id: "english", label: "English" },
  { id: "hindi", label: "हिंदी" },
];
const FAMILY_LABELS = ["Self", "Mother", "Father", "Spouse", "Child", "Family member"];

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

async function compressImageToBase64(file: File): Promise<{ mime: string; data: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
  return { mime: "image/jpeg", data: dataUrl.split(",")[1] ?? "" };
}

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<ReportLanguage>("hinglish");
  const [patientLabel, setPatientLabel] = useState("Self");
  const [report, setReport] = useState<AnalyzedReport | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function chooseFile(candidate?: File) {
    if (!candidate || busy) return;
    setError("");
    setReport(null);
    const isPdf = candidate.type === "application/pdf" || /\.pdf$/i.test(candidate.name);
    const isImg = candidate.type.startsWith("image/");
    if (!isPdf && !isImg) {
      setError("Please choose a PDF report or a clear photo (JPG, PNG, or WebP).");
      return;
    }
    if (isPdf && (candidate.size === 0 || candidate.size > MAX_PDF_BYTES)) {
      setError("PDF reports must be under 4 MB. For larger scans, upload photos of the pages.");
      return;
    }
    setFile(candidate);
  }

  async function runAnalysis(useSample = false) {
    if ((!file && !useSample) || busy) return;
    setBusy(true);
    setError("");
    setReport(null);

    try {
      let payload: Record<string, unknown>;
      if (useSample) {
        payload = {
          language,
          patientLabel,
          fileName: "sample-cbc-sugar-vitamins.pdf",
          sampleText: SAMPLE_REPORT_TEXT,
        };
      } else if (file) {
        const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        if (isPdf) {
          payload = {
            language,
            patientLabel,
            fileName: file.name,
            mime: "application/pdf",
            data: await toBase64(file),
          };
        } else {
          const compressed = await compressImageToBase64(file);
          payload = {
            language,
            patientLabel,
            fileName: file.name || "report-photo.jpg",
            mime: compressed.mime,
            data: compressed.data,
          };
        }
      } else {
        return;
      }

      const res = await fetch("/api/analyze-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as (AnalyzedReport & { error?: string }) | null;
      if (!res.ok || !data || data.error) {
        setError(data?.error || "Could not analyze the report. Please try again.");
        return;
      }

      saveAnalyzedReport(data);
      setReport(data);
    } catch {
      setError("Could not reach the analysis service. Check your internet connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const flaggedCount = report?.results.filter((r) => r.flag === "high" || r.flag === "low").length ?? 0;

  return (
    <AppShell>
      <PageHeading
        eyebrow="Structured report analyzer"
        title="Analyze a lab report"
        description="Upload a PDF or phone photo to pull out every value, highlight what needs attention, and get questions for your doctor."
        action={<Link href="/documents" className="button button-secondary">View saved reports</Link>}
      />

      <div style={{ maxWidth: 900, margin: "0 auto", display: "grid", gap: 18 }}>
        <section className="ds-card">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 14, marginBottom: 16 }}>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 650, color: "#4d5c53", marginBottom: 6 }}>
                Explanation language
              </label>
              <div style={{ display: "inline-flex", padding: 3, borderRadius: 99, background: "#e8ede6" }} role="radiogroup" aria-label="Explanation language">
                {LANGS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={language === l.id}
                    onClick={() => setLanguage(l.id)}
                    style={{
                      padding: "6px 14px",
                      border: 0,
                      borderRadius: 99,
                      background: language === l.id ? "#173d32" : "transparent",
                      color: language === l.id ? "#fff" : "#5d6c63",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="family-member" style={{ display: "block", fontSize: 12.5, fontWeight: 650, color: "#4d5c53", marginBottom: 6 }}>
                Report belongs to
              </label>
              <select
                id="family-member"
                className="select"
                value={patientLabel}
                onChange={(e) => setPatientLabel(e.target.value)}
                style={{ minWidth: 160, height: 36, borderRadius: 10 }}
              >
                {FAMILY_LABELS.map((label) => <option key={label} value={label}>{label}</option>)}
              </select>
            </div>
          </div>

          <div
            className={`dropzone ${dragging ? "dragging" : ""}`}
            onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]); }}
          >
            <span className="drop-icon"><Icon name="upload" size={20} /></span>
            <p className="drop-title">Drop a lab report PDF or photo here</p>
            <p className="drop-copy">PDF, JPG, PNG or WebP · photos are automatically optimized</p>
            <button className="button button-secondary" type="button" disabled={busy} onClick={() => inputRef.current?.click()}>
              Choose file
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp,image/*"
              hidden
              disabled={busy}
              onChange={(event) => { chooseFile(event.target.files?.[0]); event.target.value = ""; }}
              aria-label="Choose a lab report PDF or photo"
            />
          </div>

          {file && (
            <div className="file-selected">
              <span className="file-icon"><Icon name="file" size={16} /></span>
              <span style={{ flex: 1, overflowWrap: "anywhere" }}>{file.name}</span>
              <button
                className="icon-button"
                disabled={busy}
                aria-label="Remove file"
                onClick={() => { setFile(null); setReport(null); setError(""); }}
              >
                <Icon name="x" size={16} />
              </button>
            </div>
          )}

          <div className="upload-controls" style={{ marginTop: 14, flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              className="button button-secondary"
              disabled={busy}
              onClick={() => void runAnalysis(true)}
            >
              Try with sample blood report
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={!file || busy}
              onClick={() => void runAnalysis(false)}
            >
              {busy ? "Reading report…" : "Analyze report"} <Icon name="arrow" size={14} />
            </button>
          </div>

          {error && <p role="alert" className="notice" style={{ marginTop: 14 }}>{error}</p>}
        </section>

        {report && (
          <>
            {report.redFlag && (
              <section className="ds-card ds-urgent" role="alert">
                <h2>Urgent medical attention advised</h2>
                <p style={{ marginTop: 6 }}>
                  One or more values in this report may be critical. Please consult a doctor immediately,
                  go to the nearest hospital, or call 112 in India.
                </p>
              </section>
            )}

            <section className="ds-card" aria-live="polite">
              <div className="ds-card-head">
                <div>
                  <h2>{report.reportTitle}</h2>
                  <p>{report.patientLabel} · {report.fileName} · {report.results.length} values extracted</p>
                </div>
                <span className={`ds-tag ${flaggedCount > 0 ? "amber" : ""}`}>
                  {flaggedCount > 0 ? `${flaggedCount} need attention` : "Saved to reports"}
                </span>
              </div>

              <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.65, color: "#1c2a23" }}>
                {report.summary}
              </p>

              <p className="ds-nudge" style={{ marginBottom: 18 }}>
                🩺 {report.urgencyNote}
              </p>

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

              {report.doctorQuestions.length > 0 && (
                <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid #e2e8df" }}>
                  <h3 style={{ margin: "0 0 10px", fontSize: 15.5, fontWeight: 650 }}>Questions to ask your doctor</h3>
                  <ol className="ds-qs">
                    {report.doctorQuestions.map((q) => <li key={q}>{q}</li>)}
                  </ol>
                </div>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 20, paddingTop: 16, borderTop: "1px solid #e2e8df" }}>
                <a
                  href={buildWhatsAppShareUrl(report.whatsappSummary || report.summary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-primary"
                >
                  Share summary on WhatsApp
                </a>
                <Link
                  href={`/chat?prompt=${encodeURIComponent(`I just analyzed my ${report.reportTitle}. ${report.summary} Can you explain more about the out-of-range values?`)}`}
                  className="button button-secondary"
                >
                  Ask follow-up in Chat
                </Link>
                <Link href={`/reports/${report.id}`} className="button button-secondary">
                  Open full report page
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
