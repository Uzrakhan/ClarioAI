"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Icon } from "@/components/icon";
import { PageHeading, SearchField } from "@/components/ui";
import {
  deleteSavedReport,
  listSavedReports,
  type AnalyzedReport,
} from "@/lib/report-store";

export default function DocumentsPage() {
  const [reports, setReports] = useState<AnalyzedReport[]>([]);
  const [query, setQuery] = useState("");
  const [member, setMember] = useState("All people");

  useEffect(() => {
    setReports(listSavedReports());
  }, []);

  const people = useMemo(
    () => ["All people", ...Array.from(new Set(reports.map((r) => r.patientLabel)))],
    [reports],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      const matchesQ =
        !q ||
        `${r.reportTitle} ${r.fileName} ${r.patientLabel} ${r.summary}`.toLowerCase().includes(q);
      const matchesMember = member === "All people" || r.patientLabel === member;
      return matchesQ && matchesMember;
    });
  }, [reports, query, member]);

  function onDelete(id: string) {
    setReports(deleteSavedReport(id));
  }

  return (
    <AppShell>
      <PageHeading
        eyebrow="Records"
        title="Saved reports"
        description="Every report you analyze on this device is saved here so you can reopen or share it anytime."
        action={
          <Link href="/upload" className="button button-primary">
            <Icon name="upload" size={15} /> Analyze a report
          </Link>
        }
      />

      <section className="ds-card">
        <div className="ds-card-head">
          <div>
            <h2>Your analyzed reports</h2>
            <p>{filtered.length} of {reports.length} saved locally on your browser</p>
          </div>
          {reports.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <SearchField value={query} onChange={setQuery} placeholder="Search reports or tests" />
              <select
                className="select"
                aria-label="Filter by family member"
                value={member}
                onChange={(e) => setMember(e.target.value)}
              >
                {people.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "36px 16px" }}>
            <p style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 600 }}>
              {reports.length === 0 ? "No saved reports yet" : "No reports match your search"}
            </p>
            <p style={{ margin: "0 0 18px", color: "#6b786f", fontSize: 14 }}>
              {reports.length === 0
                ? "Upload a lab report PDF or phone photo—or try the sample report—to see it saved here."
                : "Try another search word or switch the family filter."}
            </p>
            <Link href="/upload" className="button button-primary">
              Analyze your first report
            </Link>
          </div>
        ) : (
          <div className="ds-insight">
            {filtered.map((r) => {
              const flagged = r.results.filter((x) => x.flag === "high" || x.flag === "low").length;
              return (
                <div
                  key={r.id}
                  className="ds-insight-row"
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="ds-insight-main">
                      <Link href={`/reports/${r.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                        <b>{r.reportTitle}</b>
                      </Link>
                      <span>{r.patientLabel}</span>
                      <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                      {flagged > 0 ? (
                        <span className="ds-pill high">{flagged} FLAGGED</span>
                      ) : (
                        <span className="ds-pill" style={{ background: "#e5f3ea", color: "#1b5e3a" }}>ALL NORMAL</span>
                      )}
                    </div>
                    <p style={{ marginTop: 4 }}>{r.summary}</p>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Link href={`/reports/${r.id}`} className="button button-secondary">Open</Link>
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => onDelete(r.id)}
                      aria-label={`Delete ${r.reportTitle}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}
