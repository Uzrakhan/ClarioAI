"use client";

import { useState } from "react";
import type { AnalyzedReport } from "@/lib/report-store";

type PrevMap = Record<string, { value: string; date: string; delta: number | null }>;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPrintableHtml(report: AnalyzedReport, prevMap: PrevMap): string {
  const flagged = report.results.filter((r) => r.flag === "high" || r.flag === "low");
  const dateStr = new Date(report.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const rowsHtml = report.results
    .map((r) => {
      const prev = prevMap[r.testName];
      const flagBg =
        r.flag === "high"
          ? "#fde8e6;color:#9b2c20"
          : r.flag === "low"
            ? "#fef1dc;color:#9a5a12"
            : "#e7f4ec;color:#1b5e3a";
      const prevStr = prev
        ? `${escapeHtml(prev.value)} (${new Date(prev.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })})`
        : "—";
      return `<tr>
        <td><strong>${escapeHtml(r.testName)}</strong>${r.explanation ? `<div class="ex">${escapeHtml(r.explanation)}</div>` : ""}</td>
        <td class="num">${escapeHtml(r.value)} ${escapeHtml(r.unit)}</td>
        <td>${escapeHtml(r.referenceRange || "—")}</td>
        <td><span class="pill" style="background:${flagBg}">${escapeHtml(r.flag.toUpperCase())}</span></td>
        <td>${prevStr}</td>
      </tr>`;
    })
    .join("");

  const questionsHtml = report.doctorQuestions
    .map((q) => `<li>${escapeHtml(q)}</li>`)
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ClarioAI Doctor Visit Brief — ${escapeHtml(report.reportTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #16231c; margin: 0; padding: 28px; background: #fff; line-height: 1.45; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #173d32; padding-bottom: 12px; margin-bottom: 16px; }
    .brand { font-size: 18px; font-weight: 700; color: #173d32; letter-spacing: -0.02em; }
    .brand span { color: #2d7a57; }
    .sub { font-size: 11px; color: #617168; margin-top: 2px; }
    .meta { text-align: right; font-size: 12px; color: #4a5a51; }
    .meta strong { color: #16231c; }
    .title { font-size: 20px; font-weight: 700; margin: 0 0 6px; }
    .urgent { padding: 10px 14px; border: 1.5px solid #c94736; background: #fdf0ee; color: #8c261b; border-radius: 8px; font-size: 12.5px; margin-bottom: 14px; font-weight: 600; }
    .box { padding: 12px 14px; border: 1px solid #dce4dc; border-radius: 8px; background: #f8faf8; margin-bottom: 16px; font-size: 13px; }
    .box p { margin: 0 0 6px; }
    .box p:last-child { margin-bottom: 0; }
    h3 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #173d32; margin: 16px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; padding: 7px 8px; background: #eef3ee; border-bottom: 1px solid #ccd6cc; font-size: 11px; text-transform: uppercase; color: #394b41; }
    td { padding: 7px 8px; border-bottom: 1px solid #e6ece6; vertical-align: top; }
    td.num { font-weight: 600; white-space: nowrap; }
    .ex { font-size: 11px; color: #56665d; margin-top: 2px; }
    .pill { display: inline-block; padding: 2px 7px; border-radius: 99px; font-size: 10px; font-weight: 700; }
    ol { margin: 6px 0 0; padding-left: 18px; font-size: 12.5px; }
    ol li { margin: 5px 0; }
    .notes { margin-top: 14px; border: 1px dashed #bcc8be; border-radius: 8px; padding: 10px 12px; min-height: 70px; font-size: 11px; color: #7a8880; }
    .foot { margin-top: 18px; padding-top: 8px; border-top: 1px solid #e2e8e2; font-size: 10.5px; color: #6e7c74; display: flex; justify-content: space-between; }
    @media print {
      body { padding: 0; }
      @page { margin: 12mm; size: A4; }
    }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">Clario<span>AI</span> — Doctor Visit Brief</div>
      <div class="sub">Patient-prepared 1-page lab summary · Not a clinical diagnosis</div>
    </div>
    <div class="meta">
      <div><strong>Profile:</strong> ${escapeHtml(report.patientLabel)}</div>
      <div><strong>Report Date:</strong> ${escapeHtml(dateStr)}</div>
      <div><strong>Flagged:</strong> ${flagged.length} of ${report.results.length} values</div>
    </div>
  </div>

  <h1 class="title">${escapeHtml(report.reportTitle)}</h1>

  ${report.redFlag ? `<div class="urgent">URGENT FLAG: One or more values may require immediate medical evaluation.</div>` : ""}

  <div class="box">
    <p><strong>Summary:</strong> ${escapeHtml(report.summary)}</p>
    <p><strong>Next step (${escapeHtml(report.urgency.toUpperCase())}):</strong> ${escapeHtml(report.urgencyNote)}</p>
  </div>

  <h3>Extracted Lab Values (Abnormal First)</h3>
  <table>
    <thead>
      <tr>
        <th style="width:42%">Test</th>
        <th>Result</th>
        <th>Ref. Range</th>
        <th>Flag</th>
        <th>Previous</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  ${questionsHtml ? `<h3>Questions for the Doctor</h3><ol>${questionsHtml}</ol>` : ""}

  <div class="notes">Doctor's notes / follow-up plan:</div>

  <div class="foot">
    <span>Generated by ClarioAI (clarioai-jade.vercel.app)</span>
    <span>For health literacy only. Always verify against the original lab PDF.</span>
  </div>
</body>
</html>`;
}

export function DoctorBriefButton({
  report,
  previousMap = {},
  variant = "secondary",
}: {
  report: AnalyzedReport;
  previousMap?: PrevMap;
  variant?: "primary" | "secondary";
}) {
  const [busy, setBusy] = useState(false);

  function openBrief() {
    setBusy(true);
    try {
      const html = buildPrintableHtml(report, previousMap);
      const win = window.open("", "_blank", "width=880,height=960");
      if (!win) {
        // Fallback: trigger blob download if popup blocked
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `ClarioAI-Doctor-Brief-${report.patientLabel.replace(/\s+/g, "-")}.html`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return;
      }
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => {
        try { win.print(); } catch { /* ignore */ }
      }, 250);
    } finally {
      setTimeout(() => setBusy(false), 300);
    }
  }

  return (
    <button
      type="button"
      className={variant === "primary" ? "button button-primary" : "button button-secondary"}
      onClick={openBrief}
      disabled={busy}
    >
      {busy ? "Preparing brief…" : "Doctor Visit Brief (PDF)"}
    </button>
  );
}
