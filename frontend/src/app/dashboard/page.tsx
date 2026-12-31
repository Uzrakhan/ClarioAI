"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Icon } from "@/components/icon";
import { BiomarkerTrendCharts } from "@/components/trend-charts";
import { PageHeading } from "@/components/ui";
import { fetchPatients, syncAndListReports, type CloudPatient } from "@/lib/cloud-vault";
import { buildWhatsAppShareUrl, type AnalyzedReport } from "@/lib/report-store";

const askPrompts = [
  "Explain my blood report in simple Hinglish",
  "Which values are out of the normal range?",
  "What should I ask my doctor?",
];

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

export default function DashboardPage() {
  const [reports, setReports] = useState<AnalyzedReport[]>([]);
  const [patients, setPatients] = useState<CloudPatient[]>([]);
  const [syncedToCloud, setSyncedToCloud] = useState(false);

  useEffect(() => {
    let active = true;
    syncAndListReports().then((res) => {
      if (active) {
        setReports(res.reports);
        setSyncedToCloud(res.syncedToCloud);
      }
    });
    fetchPatients()
      .then((list) => {
        if (active) setPatients(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const latest = reports[0] ?? null;
  const peopleCount = patients.length > 0 ? patients.length : new Set(reports.map((r) => r.patientLabel)).size;
  const totalFlagged = reports.reduce(
    (sum, r) => sum + r.results.filter((x) => x.flag === "high" || x.flag === "low").length,
    0,
  );
  const latestAbnormal = latest?.results.filter((r) => r.flag === "high" || r.flag === "low") ?? [];

  const stats = [
    {
      label: "Saved reports",
      value: reports.length,
      foot: syncedToCloud ? "Synced to cloud vault" : "Saved on this device",
      icon: "file" as const,
    },
    { label: "Family profiles", value: peopleCount, foot: "People in your vault", icon: "users" as const },
    { label: "Flagged values", value: totalFlagged, foot: "Outside normal range", icon: "clock" as const, warn: totalFlagged > 0 },
    { label: "Cloud sync", value: syncedToCloud ? "On" : "Local", foot: syncedToCloud ? "Phone & laptop synced" : "Sign in to sync", icon: "check" as const },
  ];

  const steps = [
    { done: patients.length > 0, label: "Add a family profile", href: "/patients" },
    { done: reports.length > 0, label: "Analyze your first lab report", href: "/upload" },
    { done: syncedToCloud, label: "Sync reports to your free cloud vault", href: "/login" },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <AppShell>
      <PageHeading
        eyebrow="Overview"
        title="Welcome to ClarioAI"
        description="Understand lab reports in Hinglish, Hindi or English and keep your family's summaries synced in one place."
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link className="button button-secondary" href="/chat">Ask ClarioAI</Link>
            <Link className="button button-primary" href="/upload">Analyze a report</Link>
          </div>
        }
      />

      <section className="ds-ask" aria-labelledby="ask-h">
        <div>
          <h2 id="ask-h">Understand any lab report in seconds</h2>
          <p>
            Upload a PDF or phone photo, or speak your question by voice, and get a clear explanation in
            Hinglish, Hindi or English with practical questions for your doctor.
          </p>
          <div className="ds-ask-actions">
            <Link className="ds-btn-mint" href="/upload">Analyze a report</Link>
            <Link className="ds-btn-line" href="/chat">Open AI Chat</Link>
          </div>
        </div>
        <div className="ds-ask-chips">
          <span>Try asking</span>
          {askPrompts.map((p) => (
            <Link key={p} className="ds-chip" href={`/chat?prompt=${encodeURIComponent(p)}`}>{p}</Link>
          ))}
        </div>
      </section>

      <section className="ds-stats" aria-label="Summary">
        {stats.map((s) => (
          <div key={s.label} className={"ds-stat" + (s.warn ? " warn" : "")}>
            <div className="ds-stat-top">{s.label}<span className="ds-stat-ico"><Icon name={s.icon} size={17} /></span></div>
            <div className="ds-stat-val">{s.value}</div>
            <div className="ds-stat-foot">{s.foot}</div>
          </div>
        ))}
      </section>

      <div className="ds-grid">
        <div className="ds-stack">
          <BiomarkerTrendCharts reports={reports} />

          <section className="ds-card" aria-labelledby="insight-h">
            <div className="ds-card-head">
              <div>
                <h2 id="insight-h">{latest ? latest.reportTitle : "Latest report, explained"}</h2>
                <p>{latest ? `${latest.patientLabel} · ${new Date(latest.createdAt).toLocaleDateString()}` : "Analyze a report to see its highlights here"}</p>
              </div>
              {latest && (
                <a
                  href={buildWhatsAppShareUrl(latest.whatsappSummary || latest.summary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ds-more"
                >
                  Share on WhatsApp
                </a>
              )}
            </div>

            {latest ? (
              <div className="ds-insight">
                {(latestAbnormal.length > 0 ? latestAbnormal : latest.results.slice(0, 4)).map((r, i) => (
                  <div key={`${r.testName}-${i}`} className="ds-insight-row">
                    <div className="ds-insight-main">
                      <b>{r.testName}</b>
                      <span>{r.value}{r.unit ? ` ${r.unit}` : ""}</span>
                      {r.flag === "low" || r.flag === "high" ? (
                        <span className={`ds-pill ${r.flag}`}>{r.flag.toUpperCase()}</span>
                      ) : null}
                    </div>
                    <p>{r.explanation}</p>
                  </div>
                ))}
                <p className="ds-nudge">🩺 {latest.urgencyNote}</p>
              </div>
            ) : (
              <div className="ds-card-body">
                <p style={{ margin: "0 0 14px", color: "#6b786f", fontSize: 14.5, lineHeight: 1.55 }}>
                  You haven&apos;t analyzed a report yet. Upload a PDF/photo or test with a sample blood report.
                </p>
                <Link href="/upload" className="button button-primary">Analyze your first report</Link>
              </div>
            )}
          </section>

          {latest && latest.doctorQuestions.length > 0 && (
            <section className="ds-card" aria-labelledby="qs-h">
              <div className="ds-card-head">
                <div><h2 id="qs-h">Questions for your doctor</h2><p>From your latest analyzed report</p></div>
                <Link href={`/reports/${latest.id}`} className="ds-more">Open report</Link>
              </div>
              <ol className="ds-qs">{latest.doctorQuestions.map((q) => <li key={q}>{q}</li>)}</ol>
            </section>
          )}

          <section className="ds-card" aria-labelledby="recent-h">
            <div className="ds-card-head">
              <div><h2 id="recent-h">Recent reports</h2><p>{syncedToCloud ? "Synced across your devices" : "Saved from your report analyzer"}</p></div>
              <Link href="/documents" className="ds-more">View all</Link>
            </div>
            {reports.length === 0 ? (
              <p className="ds-card-body" style={{ margin: 0, color: "#6b786f", fontSize: 14 }}>No reports saved yet.</p>
            ) : (
              <ul className="ds-people">
                {reports.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    <Link href={`/reports/${r.id}`}>
                      <span className="ds-avatar" aria-hidden="true">{r.fileKind}</span>
                      <span><strong>{r.reportTitle}</strong><small>{r.patientLabel} · {new Date(r.createdAt).toLocaleDateString()}</small></span>
                      <span className="chev"><Icon name="chevron" size={16} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="ds-stack">
          <section className="ds-card" aria-labelledby="start-h">
            <div className="ds-card-head">
              <div><h2 id="start-h">Get started</h2><p>{doneCount} of {steps.length} done</p></div>
            </div>
            <div className="ds-progress" aria-hidden="true"><i style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
            <ul className="ds-check">
              {steps.map((s) => (
                <li key={s.label} className={s.done ? "done" : ""}>
                  <Link href={s.href}>
                    <span className="box">{s.done && <Icon name="check" size={13} />}</span>
                    <span>{s.label}</span>
                    {!s.done && <span className="go">Start</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="ds-card" aria-labelledby="people-h">
            <div className="ds-card-head">
              <div><h2 id="people-h">Family profiles</h2><p>Synced to your account</p></div>
              <Link href="/patients" className="ds-more">Manage</Link>
            </div>
            {patients.length === 0 ? (
              <p style={{ margin: 0, padding: "12px 20px 18px", color: "#6b786f", fontSize: 13.5 }}>
                No family profiles added yet.
              </p>
            ) : (
              <ul className="ds-people">
                {patients.slice(0, 4).map((p) => (
                  <li key={p.id}>
                    <Link href={`/patients/${p.id}`}>
                      <span className="ds-avatar" aria-hidden="true">{initials(p.display_name)}</span>
                      <span><strong>{p.display_name}</strong><small>{p.relationship}</small></span>
                      <span className="chev"><Icon name="chevron" size={16} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ds-card ds-urgent" aria-labelledby="urgent-h">
            <h2 id="urgent-h">When to get help urgently</h2>
            <ul>
              <li>Chest pain or pressure</li>
              <li>Trouble breathing</li>
              <li>Sudden weakness, confusion or trouble speaking</li>
              <li>Heavy bleeding or a severe allergic reaction</li>
            </ul>
            <p>In India, call 112 or go to the nearest hospital. Don&apos;t wait for an AI reply.</p>
          </section>
        </div>
      </div>

      <p className="ds-fine">
        ClarioAI is a health literacy tool, not a medical service. Always consult a qualified doctor.
      </p>
    </AppShell>
  );
}
