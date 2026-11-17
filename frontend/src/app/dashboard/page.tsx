import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Icon } from "@/components/icon";
import { DocumentTable, PageHeading } from "@/components/ui";
import { documents, patients } from "@/lib/mock-data";

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

// Sample insight card. Replace with real data once report explanations are live.
const insight = [
  { name: "Haemoglobin", value: "10.8 g/dL", flag: "low", text: "Khoon mein oxygen le jaane wala hissa thoda kam hai, aksar iron ki kami se." },
  { name: "Fasting glucose", value: "118 mg/dL", flag: "high", text: "Khaali pet sugar normal se thoda zyada hai." },
  { name: "Vitamin D", value: "14 ng/mL", flag: "low", text: "Vitamin D kaafi kam hai." },
] as const;

export default function DashboardPage() {
  const ready = documents.filter((d) => d.status === "Ready").length;
  const review = documents.filter((d) => d.status === "In review").length;

  const stats = [
    { label: "Patients", value: patients.length, foot: "Profiles in your family", icon: "users" as const },
    { label: "Documents", value: documents.length, foot: "Reports and records", icon: "file" as const },
    { label: "Ready", value: ready, foot: "Available to open", icon: "check" as const },
    { label: "In review", value: review, foot: "Being checked", icon: "clock" as const, warn: true },
  ];

  return (
    <AppShell>
      <PageHeading
        eyebrow="Overview"
        title="Welcome back"
        description="A clear view of your family's reports, all in one place."
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link className="button button-secondary" href="/patients">Add patient</Link>
            <Link className="button button-primary" href="/upload">Add a report</Link>
          </div>
        }
      />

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
          <section className="ds-card" aria-labelledby="recent-h">
            <div className="ds-card-head">
              <div><h2 id="recent-h">Recent documents</h2><p>Latest activity across all patients</p></div>
              <Link href="/documents" className="ds-more">View all</Link>
            </div>
            <DocumentTable rows={documents.slice(0, 5)} />
          </section>

          <section className="ds-card" aria-labelledby="insight-h">
            <div className="ds-card-head">
              <div><h2 id="insight-h">Latest report, explained</h2><p>Complete blood count, sugar and vitamins</p></div>
              <span className="ds-tag amber">Sample</span>
            </div>
            <div className="ds-insight">
              {insight.map((r) => (
                <div key={r.name} className="ds-insight-row">
                  <div className="ds-insight-main">
                    <b>{r.name}</b>
                    <span>{r.value}</span>
                    <span className={`ds-pill ${r.flag}`}>{r.flag === "low" ? "LOW" : "HIGH"}</span>
                  </div>
                  <p lang="en">{r.text}</p>
                </div>
              ))}
              <p className="ds-nudge">🩺 Is hafte doctor se milein aur in values ke baare mein poochhein.</p>
            </div>
          </section>
        </div>

        <div className="ds-stack">
          <section className="ds-card" aria-labelledby="people-h">
            <div className="ds-card-head">
              <div><h2 id="people-h">Patients</h2><p>Open a profile to see their records</p></div>
              <Link href="/patients" className="ds-more">Manage</Link>
            </div>
            <ul className="ds-people">
              {patients.map((p) => {
                const count = documents.filter((d) => d.patientId === p.id).length;
                return (
                  <li key={p.id}>
                    <Link href={`/patients/${p.id}`}>
                      <span className="ds-avatar" aria-hidden="true">{initials(p.name)}</span>
                      <span><strong>{p.name}</strong><small>{count} {count === 1 ? "document" : "documents"}</small></span>
                      <span className="chev"><Icon name="chevron" size={16} /></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="ds-card ds-soon" aria-labelledby="soon-h">
            <span className="ds-tag">Coming soon</span>
            <h2 id="soon-h">Scans explained too</h2>
            <p>
              MRI, CT and other scan reports will be explained in plain language. This is planned,
              not live yet, and will never replace your doctor or radiologist.
            </p>
          </section>
        </div>
      </div>

      <p className="ds-fine">
        ClarioAI is a health literacy tool, not a medical service. Always consult a qualified doctor.
        Sample data only.
      </p>
    </AppShell>
  );
}