"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Icon } from "@/components/icon";
import { PageHeading, SearchField } from "@/components/ui";
import {
  createPatientProfile,
  fetchPatients,
  syncAndListReports,
  type CloudPatient,
} from "@/lib/cloud-vault";
import type { AnalyzedReport } from "@/lib/report-store";

export default function PatientsPage() {
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [patients, setPatients] = useState<CloudPatient[]>([]);
  const [reports, setReports] = useState<AnalyzedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("Self");

  const filtered = useMemo(
    () =>
      patients.filter((patient) =>
        `${patient.display_name} ${patient.relationship}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [patients, query],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [patientRows, synced] = await Promise.all([fetchPatients(), syncAndListReports()]);
      setPatients(patientRows);
      setReports(synced.reports);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load family profiles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function countReportsFor(patient: CloudPatient) {
    const nameLower = patient.display_name.trim().toLowerCase();
    const relLower = patient.relationship.trim().toLowerCase();
    return reports.filter((r) => {
      if (r.patientId && r.patientId === patient.id) return true;
      const label = r.patientLabel.trim().toLowerCase();
      return label === nameLower || (relLower === "self" && label === "self");
    }).length;
  }

  async function addPatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    setFormError("");
    try {
      const patient = await createPatientProfile(trimmed, relationship);
      setPatients((current) => [patient, ...current]);
      setName("");
      setRelationship("Family member");
      setShowForm(false);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Could not save the profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <PageHeading
        eyebrow="Family vault"
        title="Patients"
        description="Keep each family member's lab reports organized and synced to your account."
        action={
          <button className="button button-primary" onClick={() => setShowForm(true)}>
            <Icon name="plus" size={15} /> Add family member
          </button>
        }
      />

      <div className="toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search by name or relationship" />
        <span style={{ color: "var(--muted)", fontSize: 12 }}>
          {filtered.length} {filtered.length === 1 ? "profile" : "profiles"}
        </span>
      </div>

      {loading ? (
        <p role="status">Loading family profiles…</p>
      ) : error ? (
        <div className="panel empty-state" role="alert">
          <p>{error}</p>
          <button className="button button-secondary" onClick={() => void loadData()}>
            Try again
          </button>
        </div>
      ) : filtered.length ? (
        <div className="patient-grid">
          {filtered.map((patient) => {
            const initials = patient.display_name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase())
              .join("");
            const docCount = countReportsFor(patient);
            return (
              <Link className="panel patient-card" href={`/patients/${patient.id}`} key={patient.id}>
                <div className="patient-card-top">
                  <span className="patient-avatar">{initials}</span>
                  <span style={{ color: "#839087" }}>
                    <Icon name="chevron" size={16} />
                  </span>
                </div>
                <h2 className="patient-name">{patient.display_name}</h2>
                <div className="patient-rel">{patient.relationship}</div>
                <div className="patient-details">
                  <span>
                    {docCount} {docCount === 1 ? "report" : "reports"} · Added{" "}
                    {new Date(patient.created_at).toLocaleDateString()}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="panel empty-state">
          <span className="empty-icon">
            <Icon name="users" size={19} />
          </span>
          <p className="empty-title">{query ? "No profiles match that search" : "No family profiles yet"}</p>
          <p className="empty-copy">
            {query
              ? "Try another name or relationship."
              : "Add a profile for yourself, Mother, or Father to organize reports and track health trends."}
          </p>
          {!query && (
            <button className="button button-primary" style={{ marginTop: 12 }} onClick={() => setShowForm(true)}>
              <Icon name="plus" size={15} /> Add first profile
            </button>
          )}
        </div>
      )}

      {showForm && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowForm(false);
          }}
        >
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="add-patient-title">
            <div className="modal-head">
              <div>
                <h2 className="modal-title" id="add-patient-title">
                  Add a family member
                </h2>
                <p className="modal-copy">Create a private profile synced to your ClarioAI account.</p>
              </div>
              <button className="icon-button" onClick={() => setShowForm(false)} aria-label="Close form">
                <Icon name="x" size={17} />
              </button>
            </div>

            <form onSubmit={addPatient}>
              <div className="form-field">
                <label className="form-label" htmlFor="patient-name">
                  Full name
                </label>
                <input
                  id="patient-name"
                  className="input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Asha Sharma"
                  required
                  autoFocus
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="patient-relationship">
                  Relationship
                </label>
                <select
                  id="patient-relationship"
                  className="input"
                  value={relationship}
                  onChange={(event) => setRelationship(event.target.value)}
                >
                  <option>Self</option>
                  <option>Mother</option>
                  <option>Father</option>
                  <option>Spouse</option>
                  <option>Child</option>
                  <option>Family member</option>
                  <option>Other</option>
                </select>
              </div>

              <p className="notice" style={{ margin: "4px 0 16px" }}>
                Only add a person whose health records you have permission to manage.
              </p>

              {formError && (
                <p role="alert" className="notice">
                  {formError}
                </p>
              )}

              <div className="modal-actions">
                <button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={saving}>
                  {saving ? "Saving…" : "Save profile"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AppShell>
  );
}
