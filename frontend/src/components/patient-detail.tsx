"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { BiomarkerTrendCharts } from "@/components/trend-charts";
import { PageHeading } from "@/components/ui";
import {
  deletePatientProfile,
  fetchPatientById,
  fetchReportsForPatient,
  type CloudPatient,
} from "@/lib/cloud-vault";
import type { AnalyzedReport } from "@/lib/report-store";

export function PatientDetail({ id }: { id: string }) {
  const router = useRouter();
  const [patient, setPatient] = useState<CloudPatient | null>(null);
  const [reports, setReports] = useState<AnalyzedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchPatientById(id)
      .then(async (record) => {
        if (!active) return;
        if (!record) {
          setError("Profile not found or access denied.");
          setPatient(null);
          return;
        }
        setPatient(record);
        const linked = await fetchReportsForPatient(record);
        if (active) setReports(linked);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load this profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);

  async function onDeleteProfile() {
    if (!patient || deleting) return;
    setDeleting(true);
    try {
      await deletePatientProfile(patient.id);
      router.replace("/patients");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete profile.");
      setDeleting(false);
    }
  }

  if (loading) return <p role="status">Loading profile…</p>;

  if (error || !patient) {
    return (
      <div className="panel empty-state" role="alert">
        <p>{error || "Profile not found."}</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 12 }}>
          <button className="button button-secondary" onClick={() => setAttempt((v) => v + 1)}>
            Try again
          </button>
          <Link href="/patients" className="button button-primary">
            Back to patients
          </Link>
        </div>
      </div>
    );
  }

  const initials = patient.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const analyzeHref = `/upload?patientId=${encodeURIComponent(patient.id)}&patientName=${encodeURIComponent(patient.display_name)}`;

  return (
    <>
      <PageHeading
        eyebrow="Family profile"
        title={patient.display_name}
        description={`${patient.relationship} · ${reports.length} ${reports.length === 1 ? "saved report" : "saved reports"}`}
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href={analyzeHref} className="button button-primary">
              <Icon name="upload" size={15} /> Analyze report
            </Link>
            <Link href="/patients" className="button button-secondary">
              Back to patients
            </Link>
          </div>
        }
      />

      <div className="patient-overview">
        <section className="panel patient-info">
          <span className="patient-avatar">{initials}</span>
          <div style={{ flex: 1 }}>
            <h2 className="info-name">{patient.display_name}</h2>
            <div className="info-sub">{patient.relationship}</div>
            <div className="info-fields">
              <div>
                <div className="info-field-label">Added</div>
                <div className="info-field-value">{new Date(patient.created_at).toLocaleDateString()}</div>
              </div>
              <div>
                <div className="info-field-label">Reports</div>
                <div className="info-field-value">{reports.length}</div>
              </div>
            </div>
          </div>
        </section>

        <section className="panel" style={{ padding: 18, display: "grid", gap: 10, alignContent: "start" }}>
          <div className="eyebrow">Cloud vault</div>
          <p className="panel-description" style={{ margin: 0 }}>
            Synced to your ClarioAI account so you can access {patient.display_name}&apos;s reports on phone or laptop.
          </p>
          <button
            type="button"
            className="button button-secondary"
            disabled={deleting}
            onClick={() => void onDeleteProfile()}
            style={{ justifySelf: "start" }}
          >
            {deleting ? "Removing…" : "Delete profile"}
          </button>
        </section>
      </div>

      {reports.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <BiomarkerTrendCharts
            reports={reports}
            hideFilter
            title={`${patient.display_name}'s biomarker trends`}
          />
        </div>
      )}

      <section className="ds-card" style={{ marginTop: 18 }}>
        <div className="ds-card-head">
          <div>
            <h2>Saved lab reports</h2>
            <p>Analyzed reports linked to {patient.display_name}</p>
          </div>
          <Link href={analyzeHref} className="ds-more">
            + Add report
          </Link>
        </div>

        {reports.length === 0 ? (
          <div style={{ textAlign: "center", padding: "32px 16px" }}>
            <p style={{ margin: "0 0 8px", fontSize: 15.5, fontWeight: 600 }}>No reports yet for {patient.display_name}</p>
            <p style={{ margin: "0 0 16px", color: "#6b786f", fontSize: 14 }}>
              Upload a PDF or phone photo to explain their report and save it under this profile.
            </p>
            <Link href={analyzeHref} className="button button-primary">
              Analyze first report
            </Link>
          </div>
        ) : (
          <div className="ds-insight">
            {reports.map((r) => {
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
                      <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                      {flagged > 0 ? (
                        <span className="ds-pill high">{flagged} FLAGGED</span>
                      ) : (
                        <span className="ds-pill" style={{ background: "#e5f3ea", color: "#1b5e3a" }}>ALL NORMAL</span>
                      )}
                    </div>
                    <p style={{ marginTop: 4 }}>{r.summary}</p>
                  </div>
                  <Link href={`/reports/${r.id}`} className="button button-secondary">
                    Open report
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
