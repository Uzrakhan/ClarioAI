import Link from "next/link";
import { Icon } from "@/components/icon";
import { LiveDemo } from "@/components/live-demo";
import { ReportDemo } from "@/components/report-demo";
import { RotatingWord } from "@/components/rotating-word";
import { WhatsAppDemo } from "@/components/whatsapp-demo";
import "./marketing.css";

// TODO: replace with your real WhatsApp Business number (country code, no + or spaces)
const WHATSAPP = "https://wa.me/91XXXXXXXXXX?text=Hi";

const how = [
  { title: "Reads any lab report", copy: "Photo, scan or PDF. Every value, unit and normal range is captured exactly as printed." },
  { title: "Finds what matters", copy: "Values outside the normal range rise to the top, so you know where to look first." },
  { title: "Explains it simply", copy: "What each value means in everyday words, in the language you actually speak." },
  { title: "Tells you what to do next", copy: "ClarioAI never diagnoses. It says when to see a doctor and what to ask them." },
];

const tongues = [
  { name: "Hinglish", line: "Aapka haemoglobin thoda kam hai. Aksar iron ki kami se hota hai.", lang: "en" },
  { name: "हिंदी", line: "आपका हीमोग्लोबिन थोड़ा कम है। अक्सर आयरन की कमी से होता है।", lang: "hi" },
  { name: "English", line: "Your haemoglobin is a little low. It is often caused by low iron.", lang: "en" },
];

const promises = [
  { icon: "shield" as const, title: "Never diagnoses", copy: "It explains what your numbers mean. It never tells you what you have." },
  { icon: "activity" as const, title: "Points you to a doctor", copy: "Anything outside the normal range comes with a clear next step." },
  { icon: "check" as const, title: "Your numbers, exactly", copy: "Every value comes from your own report. Nothing is guessed or made up." },
  { icon: "folder" as const, title: "Private by design", copy: "Reports are meant to be visible only to you, and deletable whenever you want." },
];

export default function HomePage() {
  return (
    <main id="top" className="cl-page">
      <header className="cl-header">
        <div className="cl-wrap cl-header-in">
          <Link href="/" className="cl-brand" aria-label="ClarioAI home">
            <span className="cl-brand-mark"><Icon name="activity" size={16} strokeWidth={2.2} /></span>
            <span className="cl-brand-text">Clario<span>AI</span></span>
          </Link>
          <nav className="cl-nav" aria-label="Main navigation">
            <a href="#whatsapp">WhatsApp</a>
            <a href="#how-it-works">How it works</a>
            <a href="#languages">Languages</a>
            <a href="#privacy">Privacy</a>
          </nav>
          <div className="cl-actions">
            <Link href="/login" className="cl-link">Sign in</Link>
            <Link href="/signup" className="cl-btn cl-btn-solid">Open web app</Link>
          </div>
          <details className="cl-menu">
            <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
            <nav aria-label="Mobile navigation">
              <a href="#whatsapp">WhatsApp</a>
              <a href="#how-it-works">How it works</a>
              <a href="#languages">Languages</a>
              <a href="#privacy">Privacy</a>
              <Link href="/login">Sign in</Link>
              <Link href="/signup">Open web app</Link>
            </nav>
          </details>
        </div>
      </header>

      {/* Hero */}
      <section className="cl-hero cl-wrap">
        <div className="cl-hero-copy">
          <a href="#coming-soon" className="cl-pill"><i /> Coming soon: MRI &amp; CT scan explanations</a>
          <h1>Your report, explained simply in <RotatingWord /></h1>
          <p className="cl-lead">
            Confused by a lab report or a medical term? Send it on WhatsApp and get
            plain answers in your own language. ClarioAI clears the confusion and tells
            you when it&apos;s time to see a doctor.
          </p>
          <div className="cl-cta-row">
            <a href={WHATSAPP} className="cl-btn cl-btn-mint cl-btn-lg">Chat on WhatsApp</a>
            <Link href="/signup" className="cl-btn cl-btn-ghost cl-btn-lg">Use the web app</Link>
          </div>
          <ul className="cl-facts">
            <li><b>Photo or PDF</b> of any report</li>
            <li><b>Hinglish</b>, Hindi &amp; English</li>
            <li><b>Plain answers</b> about reports and conditions, never a diagnosis</li>
          </ul>
        </div>

        <div className="cl-stage">
          <div className="cl-stage-glow" />
          <WhatsAppDemo script="report" />
          <div className="cl-float" aria-hidden="true">
            <small>From your report</small>
            <b>3 values need attention</b>
            <span><i className="low" /> Haemoglobin <em>Low</em></span>
            <span><i className="high" /> Fasting glucose <em>High</em></span>
          </div>
          <p className="cl-stage-note">Simulated chat using a sample report</p>
        </div>
      </section>

      {/* WhatsApp */}
      <section id="whatsapp" className="cl-section cl-wrap cl-split">
        <div className="cl-stage cl-stage-sm">
          <WhatsAppDemo script="followup" />
        </div>
        <div>
          <h2>Send a photo. Get answers.</h2>
          <p className="cl-sub">
            No app to download and no long forms. Forward your report on WhatsApp and
            ask anything, by text or by voice note.
          </p>
          <ul className="cl-points">
            <li><b>Photo or PDF, any lab</b><span>Even a quick phone photo or a scanned copy works.</span></li>
            <li><b>Ask by voice note</b><span>Speak your question the way you would to a family member.</span></li>
            <li><b>Share with family</b><span>Get a simple summary you can forward to parents or siblings.</span></li>
          </ul>
          <a href={WHATSAPP} className="cl-btn cl-btn-mint cl-btn-lg">Chat on WhatsApp</a>
        </div>
      </section>

      {/* Main feature: the explained report */}
      <section id="how-it-works" className="cl-section cl-wrap">
        <div className="cl-head">
          <h2>Three pages of numbers, made clear.</h2>
          <p>Switch the language and watch the same report explained three ways.</p>
        </div>
        <div className="cl-feature">
          <ReportDemo />
          <ol className="cl-how">
            {how.map((h, i) => (
              <li key={h.title}>
                <span className="cl-num">{i + 1}</span>
                <div><h3>{h.title}</h3><p>{h.copy}</p></div>
              </li>
            ))}
          </ol>
        </div>
        <p className="cl-fine">Sample report with made-up values, for illustration only.</p>
      </section>

      {/* Languages */}
      <section id="languages" className="cl-section cl-wrap">
        <div className="cl-head">
          <h2>Explained the way you speak.</h2>
          <p>Hinglish first, because that&apos;s how most of us actually talk. More Indian languages are planned.</p>
        </div>
        <div className="cl-tongues">
          {tongues.map((t) => (
            <article key={t.name} className="cl-card">
              <h3 lang={t.lang}>{t.name}</h3>
              <p lang={t.lang}>“{t.line}”</p>
            </article>
          ))}
        </div>
      </section>

      {/* Web app / family library */}
      <section className="cl-section cl-wrap">
        <div className="cl-head">
          <h2>Every report, one place for the family.</h2>
          <p>Keep each person&apos;s reports in their own profile in the web app, and find any of them in seconds.</p>
        </div>
        <LiveDemo />
      </section>

      {/* Coming soon: scans */}
      <section id="coming-soon" className="cl-section cl-wrap cl-split cl-soon">
        <div>
          <span className="cl-badge">Coming soon</span>
          <h2>Scans explained too.</h2>
          <p className="cl-sub">
            Soon you&apos;ll be able to add MRI, CT and other scan reports and get an easy
            explanation of what they say, in your language. It is planned, not live yet, and it
            will never replace your radiologist or doctor.
          </p>
          <ul className="cl-chips cl-chips-row">
            {["MRI", "CT scan", "X-ray", "Ultrasound"].map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
        <div className="cl-scan" aria-hidden="true">
          <div className="cl-scan-ring r1" /><div className="cl-scan-ring r2" /><div className="cl-scan-ring r3" />
          <div className="cl-scan-line" />
          <span className="cl-scan-tag">Coming soon</span>
        </div>
      </section>

      {/* Trust */}
      <section id="privacy" className="cl-privacy">
        <div className="cl-wrap cl-privacy-in cl-privacy-wide">
          <div>
            <h2>Built to explain, never to diagnose.</h2>
            <p>
              ClarioAI is a health literacy tool, not a medical service. It is being designed
              around authenticated access, patient-level ownership and private document storage.
              The production storage and access workflow is still under development, so this
              preview should not be used for real medical records.
            </p>
          </div>
          <div className="cl-promises">
            {promises.map((p) => (
              <div key={p.title}>
                <span className="cl-ico"><Icon name={p.icon} size={18} /></span>
                <h3>{p.title}</h3>
                <p>{p.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cl-final cl-wrap">
        <h2>Your next report doesn&apos;t have to be confusing.</h2>
        <p>Send it on WhatsApp, or open the web app.</p>
        <div className="cl-cta-row cl-center">
          <a href={WHATSAPP} className="cl-btn cl-btn-mint cl-btn-lg">Chat on WhatsApp</a>
          <Link href="/signup" className="cl-btn cl-btn-ghost cl-btn-lg">Use the web app</Link>
        </div>
      </section>

      <footer className="cl-footer">
        <div className="cl-wrap">
          <div className="cl-footer-top">
            <Link href="/" className="cl-brand">
              <span className="cl-brand-mark"><Icon name="activity" size={16} strokeWidth={2.2} /></span>
              <span className="cl-brand-text">Clario<span>AI</span></span>
            </Link>
            <nav aria-label="Footer navigation">
              <a href="#whatsapp">WhatsApp</a>
              <a href="#how-it-works">How it works</a>
              <a href="#languages">Languages</a>
              <Link href="/dashboard">Web app</Link>
              <Link href="/login">Sign in</Link>
            </nav>
          </div>
          <p className="cl-footer-bottom">
            ClarioAI is a health literacy tool, not a medical diagnostic service. Explanations are for
            information only. Always consult a qualified doctor for medical advice. © 2026 ClarioAI
          </p>
        </div>
      </footer>
    </main>
  );
}