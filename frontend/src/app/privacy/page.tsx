"use client";

import { useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/ui";
import { deleteAllUserData } from "@/lib/cloud-vault";

export default function PrivacyPage() {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState("");

  async function handleDeleteAll() {
    setDeleting(true);
    setStatus("");
    try {
      const res = await deleteAllUserData();
      setConfirming(false);
      setStatus(
        res.cloudCleared
          ? "All your saved reports, chat history, and family profiles have been deleted from both this device and your cloud vault."
          : "All your saved reports and chat history on this device have been permanently cleared.",
      );
    } catch {
      setStatus("Could not delete all data right now. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell>
      <PageHeading
        eyebrow="Privacy & safety"
        title="Your health data stays under your control"
        description="How ClarioAI handles reports, redacts personal details, and lets you delete everything in one click."
        action={<Link href="/chat" className="button button-secondary">Back to chat</Link>}
      />

      <div style={{ maxWidth: 820, display: "grid", gap: 16 }}>
        <section className="ds-card" style={{ padding: "20px 22px" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 16 }}>1. Health literacy only — never a diagnosis</h2>
          <p style={{ margin: 0, color: "#4d5c53", fontSize: 14.5, lineHeight: 1.65 }}>
            ClarioAI explains lab values, written scan impressions, and medicine names in plain Hinglish, Hindi, or English
            so you can have a clearer conversation with your doctor. It does not diagnose medical conditions, prescribe
            medicines, or replace emergency care. For urgent symptoms in India, always call <strong>112</strong>.
          </p>
        </section>

        <section className="ds-card" style={{ padding: "20px 22px" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 16 }}>2. Automatic personal-info redaction</h2>
          <p style={{ margin: 0, color: "#4d5c53", fontSize: 14.5, lineHeight: 1.65 }}>
            Before extracted PDF text is sent to our AI provider (Groq), ClarioAI automatically strips common personal
            identifiers including phone numbers, email addresses, Aadhaar/ABHA-style ID numbers, and explicit patient
            name/address header lines. When uploading phone photos, we also recommend cropping out your name and phone
            number if you prefer extra privacy.
          </p>
        </section>

        <section className="ds-card" style={{ padding: "20px 22px" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 16 }}>3. Where your reports &amp; chats are stored</h2>
          <ul style={{ margin: 0, paddingLeft: 20, color: "#4d5c53", fontSize: 14.5, lineHeight: 1.7 }}>
            <li><strong>Guest mode:</strong> Stored only inside your browser&apos;s local storage on this device.</li>
            <li><strong>Signed-in account:</strong> Synced privately to your Supabase account protected by Row-Level Security (RLS) so only your authenticated account can read or delete your records.</li>
            <li><strong>Raw files:</strong> Original PDFs and photos are processed in memory for explanation and are not publicly shared.</li>
          </ul>
        </section>

        <section className="ds-card" style={{ padding: "20px 22px", borderColor: "#efd3ce", background: "#fdf8f7" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 16, color: "#8a3a30" }}>Delete all my data</h2>
          <p style={{ margin: "0 0 14px", color: "#684843", fontSize: 14, lineHeight: 1.6 }}>
            Permanently remove all saved reports, chat threads, and family profiles from this browser and (if signed in)
            your cloud vault. This cannot be undone.
          </p>

          {!confirming ? (
            <button
              type="button"
              className="button button-secondary"
              style={{ borderColor: "#dfaba2", color: "#8a3a30" }}
              onClick={() => setConfirming(true)}
            >
              Delete all my saved data
            </button>
          ) : (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="button button-primary"
                style={{ background: "#a6392b" }}
                disabled={deleting}
                onClick={() => void handleDeleteAll()}
              >
                {deleting ? "Deleting…" : "Yes, permanently delete everything"}
              </button>
              <button
                type="button"
                className="button button-secondary"
                disabled={deleting}
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
            </div>
          )}

          {status && (
            <p role="status" style={{ margin: "14px 0 0", fontSize: 13.5, fontWeight: 600, color: "#1d5e3f" }}>
              {status}
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
