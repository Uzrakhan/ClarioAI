"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { PageHeading } from "@/components/ui";
import { getPatient, type BackendPatient } from "@/lib/api-client";

export function PatientDetail({ id }: { id: string }) {
  const [patient, setPatient] = useState<BackendPatient | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setPatient(null);
    setError("");
    getPatient(id).then((record) => {
      if (active) setPatient(record);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load the patient.");
    });
    return () => { active = false; };
  }, [id, attempt]);

  if (error) return <div className="panel empty-state" role="alert">
    <p>{error}</p>
    <button className="button button-secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
    <Link href="/patients">Back to patients</Link>
  </div>;
  if (!patient) return <p role="status">Loading patient…</p>;

  const initials = patient.display_name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
  return <>
    <PageHeading eyebrow="Patient record" title={patient.display_name} description="Patient profile in your workspace." action={<Link href="/patients" className="button button-secondary">Back to patients</Link>} />
    <div className="patient-overview">
      <section className="panel patient-info">
        <span className="patient-avatar">{initials}</span>
        <div style={{ flex: 1 }}>
          <h2 className="info-name">{patient.display_name}</h2>
          <div className="info-sub">{patient.relationship}</div>
          <div className="info-fields"><div>
            <div className="info-field-label">Created</div>
            <div className="info-field-value">{new Date(patient.created_at).toLocaleDateString()}</div>
          </div></div>
        </div>
      </section>
      <section className="panel" style={{ padding: 18 }}>
        <div className="eyebrow">Workspace status</div>
        <p className="panel-description">This profile is saved to your account.</p>
      </section>
    </div>
    <section className="panel empty-state">
      <Icon name="file" size={19} />
      <p className="empty-title">Medical documents</p>
      <p className="empty-copy">Document storage is not connected to patient profiles yet.</p>
    </section>
  </>;
}
