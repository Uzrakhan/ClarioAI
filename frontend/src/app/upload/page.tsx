"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { DoctorBriefButton } from "@/components/doctor-brief-button";
import { Icon } from "@/components/icon";
import { SpeakButton } from "@/components/speak-button";
import { PageHeading } from "@/components/ui";
import { fetchPatients, persistReport, type CloudPatient } from "@/lib/cloud-vault";
import {
  buildWhatsAppShareUrl,
  SAMPLE_PRESCRIPTION_TEXT,
  SAMPLE_REPORT_TEXT,
  type AnalyzedReport,
  type ReportLanguage,
} from "@/lib/report-store";

const MAX_PDF_BYTES = 4 * 1024 * 1024;
const LANGS: { id: ReportLanguage; label: string }[] = [
  { id: "hinglish", label: "Hinglish" },
  { id: "english", label: "English" },
  { id: "hindi", label: "हिंदी" },
];
const QUICK_LABELS = ["Self", "Mother", "Father", "Spouse", "Child", "Family member"];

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
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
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
  const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
  return { mime: "image/jpeg", data: dataUrl.split(",")[1] ?? "" };
}

export default function UploadPage() {
  const [mode, setMode] = useState<"lab" | "medicine">("lab");
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<ReportLanguage>("hinglish");
  const [patients, setPatients] = useState<CloudPatient[]>([]);
  const [selectedTarget, setSelectedTarget] = useState("label:Self");
  const [report, setReport] = useState<AnalyzedReport | null>(null);
  const [syncedToCloud, setSyncedToCloud] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get("patientId");
    const paramName = params.get("patientName");

    fetchPatients()
      .then((list) => {
        setPatients(list);
        if (paramId && list.some((p) => p.id === paramId)) {
          setSelectedTarget(`patient:${paramId}`);
        } else if (paramName) {
          setSelectedTarget(`label:${paramName}`);
        } else if (list.length > 0) {
          setSelectedTarget(`patient:${list[0].id}`);
        }
      })
      .catch(() => {
        if (paramName) setSelectedTarget(`label:${paramName}`);
      });
  }, []);

  function resolveTarget(): { patientId: string | null; patientLabel: string } {
    if (selectedTarget.startsWith("patient:")) {
      const pid = selectedTarget.slice("patient:".length);
      const found = patients.find((p) => p.id === pid);
      if (found) return { patientId: found.id, patientLabel: found.display_name };
    }
    const label = selectedTarget.startsWith("label:") ? selectedTarget.slice("label:".length) : "Self";
    return { patientId: null, patientLabel: label || "Self" };
  }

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
    setSyncedToCloud(false);

    const { patientId, patientLabel } = resolveTarget();

    try {
      let payload: Record<string, unknown>;
      if (useSample) {
        payload = {
          mode,
          language,
          patientLabel,
          fileName: mode === "medicine" ? "sample-prescription.pdf" : "sample-cbc-sugar-vitamins.pdf",
          sampleText: mode === "medicine" ? SAMPLE_PRESCRIPTION_TEXT : SAMPLE_REPORT_TEXT,
        };
      } else if (file) {
        const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        if (isPdf) {
          payload = {
            mode,
            language,
            patientLabel,
            fileName: file.name,
            mime: "application/pdf",
            data: await toBase64(file),
          };
        } else {
          const compressed = await compressImageToBase64(file);
          payload = {
            mode,
            language,
            patientLabel,
            fileName: file.name || (mode === "medicine" ? "medicine-photo.jpg" : "report-photo.jpg"),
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

      const enriched: AnalyzedReport = {
        ...data,
        patientId,
        patientLabel,
      };
      const saved = await persistReport(enriched);
      setSyncedToCloud(saved.syncedToCloud);
      setReport(enriched);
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
        eyebrow="Structured analyzer"
        title={mode === "medicine" ? "Explain a medicine strip or prescription" : "Analyze a lab report"}
        description={
          mode === "medicine"
            ? "Snap a photo of a medicine strip or printed prescription to understand each salt and general purpose in plain words."
            : "Upload a PDF or phone photo to pull out every value, highlight what needs attention, and get questions for your doctor."
        }
        action={<Link href="/documents" className="button button-secondary">View saved reports</Link>}
      />

      <div style={{ maxWidth: 900, margin: "0 auto", display: "grid", gap: 18 }}>
        <section className="ds-card" style={{ padding: "24px 26px" }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 20, paddingBottom: 18, borderBottom: "1px solid #edf0eb", flexWrap: "wrap" }} role="tablist" aria-label="Document type">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "lab"}
              onClick={() => { setMode("lab"); setReport(null); setError(""); }}
              className={mode === "lab" ? "button button-primary" : "button button-secondary"}
            >
              Lab report (PDF / photo)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "medicine"}
              onClick={() => { setMode("medicine"); setReport(null); setError(""); }}
              className={mode === "medicine" ? "button button-primary" : "button button-secondary"}
            >
              Medicine strip / prescription
            </button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 14, marginBottom: 16 }}>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 650, color: "#4d5c53", marginBottom: 6 }}>
                Explanation language
              </label>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 2,
                  padding: 3,
                  borderRadius: 11,
                  border: "1px solid rgba(18, 32, 25, 0.07)",
                  background: "rgba(18, 32, 25, 0.05)",
                  boxShadow: "inset 0 1px 2px rgba(18, 32, 25, 0.04)",
                }}
                role="radiogroup"
                aria-label="Explanation language"
              >
                {LANGS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={language === l.id}
                    onClick={() => setLanguage(l.id)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: 30,
                      padding: "0 13px",
                      border: 0,
                      borderRadius: 8,
                      background: language === l.id ? "#ffffff" : "transparent",
                      color: language === l.id ? "#163b2f" : "#56675e",
                      fontSize: 13,
                      fontWeight: language === l.id ? 650 : 560,
                      lineHeight: 1,
                      boxShadow:
                        language === l.id
                          ? "0 1px 2px rgba(15, 35, 25, 0.09), 0 0 0 1px rgba(18, 32, 25, 0.05)"
                          : "none",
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
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
                style={{ minWidth: 190, height: 36, borderRadius: 10 }}
              >
                {patients.length > 0 && (
                  <optgroup label="Your saved family profiles">
                    {patients.map((p) => (
                      <option key={p.id} value={`patient:${p.id}`}>
                        {p.display_name} ({p.relationship})
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Quick labels">
                  {QUICK_LABELS.map((label) => (
                    <option key={label} value={`label:${label}`}>
                      {label}
                    </option>
                  ))}
                </optgroup>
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
            <p className="drop-title">
              {mode === "medicine"
                ? "Drop a medicine strip photo or printed prescription here"
                : "Drop a lab report PDF or photo here"}
            </p>
            <p className="drop-copy">PDF, JPG, PNG or WebP · personal phone/ID info in PDFs is auto-redacted</p>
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
              {mode === "medicine" ? "Try with sample prescription" : "Try with sample blood report"}
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={!file || busy}
              onClick={() => void runAnalysis(false)}
            >
              {busy ? "Reading…" : mode === "medicine" ? "Explain medicines" : "Analyze report"} <Icon name="arrow" size={14} />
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
                  <p>
                    {report.patientLabel} · {report.fileName} · {report.results.length} values extracted ·{" "}
                    {syncedToCloud ? "Synced to cloud vault" : "Saved on this device"}
                  </p>
                </div>
                <span className={`ds-tag ${flaggedCount > 0 ? "amber" : ""}`}>
                  {flaggedCount > 0 ? `${flaggedCount} need attention` : "All normal"}
                </span>
              </div>

              <div className="ds-card-body" style={{ paddingBottom: 6 }}>
                <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.65, color: "#1c2a23" }}>
                  {report.summary}
                </p>

                <p className="ds-nudge" style={{ marginBottom: 8 }}>
                  🩺 {report.urgencyNote}
                </p>
              </div>

              <div className="ds-insight">
                {report.results.map((item, idx) => (
                  <div key={`${item.testName}-${idx}`} className="ds-insight-row">
                    <div className="ds-insight-main">
                      <b>{item.testName}</b>
                      <span>{item.value}{item.unit ? ` ${item.unit}` : ""}</span>
                      {item.referenceRange && (
                        <span style={{ fontSize: 12, color: "#76847b" }}>
                          {mode === "medicine" ? `Type: ${item.referenceRange}` : `Normal: ${item.referenceRange}`}
                        </span>
                      )}
                      {item.flag === "high" || item.flag === "low" ? (
                        <span className={`ds-pill ${item.flag}`}>
                          {mode === "medicine" ? "RX CAUTION" : item.flag.toUpperCase()}
                        </span>
                      ) : item.flag === "normal" ? (
                        <span className="ds-pill" style={{ background: "#e5f3ea", color: "#1b5e3a" }}>
                          {mode === "medicine" ? "ROUTINE" : "NORMAL"}
                        </span>
                      ) : null}
                    </div>
                    {item.explanation && <p>{item.explanation}</p>}
                  </div>
                ))}
              </div>

              {report.doctorQuestions.length > 0 && (
                <div style={{ marginTop: 10, paddingTop: 16, borderTop: "1px solid #e2e8df" }}>
                  <h3 style={{ margin: "0 20px 6px", fontSize: 15.5, fontWeight: 650 }}>Questions to ask your doctor</h3>
                  <ol className="ds-qs">
                    {report.doctorQuestions.map((q) => <li key={q}>{q}</li>)}
                  </ol>
                </div>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "16px 20px 20px", borderTop: "1px solid #e2e8df" }}>
                <SpeakButton
                  text={`${report.summary}. ${report.urgencyNote}`}
                  language={report.language}
                  className="button button-secondary"
                />
                <DoctorBriefButton report={report} variant="secondary" />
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
