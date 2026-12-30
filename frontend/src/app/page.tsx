import Link from "next/link";
import { Icon } from "@/components/icon";
import { LiveDemo } from "@/components/live-demo";
import { ReportDemo } from "@/components/report-demo";
import { RotatingWord } from "@/components/rotating-word";
import { WhatsAppDemo } from "@/components/whatsapp-demo";
import { getWhatsAppHref } from "@/lib/whatsapp-link";
import "./marketing.css";

const WHATSAPP_HREF = getWhatsAppHref("Hi ClarioAI");

const how = [
  { title: "Reads any lab report", copy: "Phone photo or PDF from any lab. Every value, unit and printed normal range is pulled cleanly." },
  { title: "Finds what matters", copy: "Values outside the normal range rise to the top with clear HIGH / LOW flags so you know where to look first." },
  { title: "Explains it simply", copy: "What each value means in everyday words—in Hinglish, Hindi or English—by text or voice." },
  { title: "Tells you what to do next", copy: "ClarioAI never diagnoses. It tells you how soon to see a doctor and gives you 3 smart questions to ask them." },
];

const tongues = [
  { name: "Hinglish", line: "Aapka haemoglobin thoda kam hai. Aksar iron ki kami se hota hai.", lang: "en" },
  { name: "हिंदी", line: "आपका हीमोग्लोबिन थोड़ा कम है। अक्सर आयरन की कमी से होता है।", lang: "hi" },
  { name: "English", line: "Your haemoglobin is a little low. It is often caused by low iron.", lang: "en" },
];

const promises = [
  { icon: "shield" as const, title: "Never diagnoses", copy: "It explains what your numbers mean. It never tells you what disease you have or changes medicines." },
  { icon: "activity" as const, title: "Points you to a doctor", copy: "Anything outside the normal range comes with a clear next step and urgent 112 red-flag alerts." },
  { icon: "check" as const, title: "Your numbers, exactly", copy: "Every value comes from your own report. Nothing is invented or guessed." },
  { icon: "folder" as const, title: "Built for Indian families", copy: "1-tap WhatsApp summary sharing so you can easily explain Mom or Dad's report to the family." },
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
            <a href="#how-it-works">How it works</a>
            <a href="#languages">Languages</a>
            <a href="#whatsapp">WhatsApp</a>
            <a href="#privacy">Safety</a>
          </nav>
          <div className="cl-actions">
            <Link href="/login" className="cl-link">Sign in</Link>
            <Link href="/chat" className="cl-btn cl-btn-solid">Try free now</Link>
          </div>
          <details className="cl-menu">
            <summary aria-label="Open navigation menu"><span /><span /><span /></summary>
            <nav aria-label="Mobile navigation">
              <a href="#how-it-works">How it works</a>
              <a href="#languages">Languages</a>
              <a href="#whatsapp">WhatsApp</a>
              <a href="#privacy">Safety</a>
              <Link href="/login">Sign in</Link>
              <Link href="/chat">Try free now</Link>
            </nav>
          </details>
        </div>
      </header>

      {/* Hero */}
      <section className="cl-hero cl-wrap">
        <div className="cl-hero-copy">
          <Link href="/upload" className="cl-pill"><i /> Free web app · PDF, photo &amp; voice questions</Link>
          <h1>Your report, explained simply in <RotatingWord /></h1>
          <p className="cl-lead">
            Confused by a blood test or lab report? Upload a photo or PDF on the web and get
            plain answers in seconds—in Hinglish, Hindi or English. Share a clean summary with
            family on WhatsApp in one tap.
          </p>
          <div className="cl-cta-row">
            <Link href="/chat" className="cl-btn cl-btn-mint cl-btn-lg">Explain a report free</Link>
            <Link href="/upload" className="cl-btn cl-btn-ghost cl-btn-lg">Structured analyzer</Link>
          </div>
          <ul className="cl-facts">
            <li><b>No signup needed</b> to try right now</li>
            <li><b>Photo, PDF or voice</b> in Hinglish, Hindi &amp; English</li>
            <li><b>Plain answers</b> and doctor questions, never a diagnosis</li>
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
          <p className="cl-stage-note">Sample explanation · Try live on the web app now</p>
        </div>
      </section>

      {/* Main feature: the explained report */}
      <section id="how-it-works" className="cl-section cl-wrap">
        <div className="cl-head">
          <h2>Three pages of numbers, made clear.</h2>
          <p>Switch the language and see how ClarioAI breaks down a blood report.</p>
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
          <p>Hinglish first, because that&apos;s how most Indian families actually talk. More regional languages coming soon.</p>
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

      {/* Web + WhatsApp Sharing */}
      <section id="whatsapp" className="cl-section cl-wrap cl-split">
        <div className="cl-stage cl-stage-sm">
          <WhatsAppDemo script="followup" />
        </div>
        <div>
          <span className="cl-badge">{WHATSAPP_HREF ? "Live now" : "Direct bot coming soon"}</span>
          <h2>Upload on web. Share on WhatsApp.</h2>
          <p className="cl-sub">
            Start right in your browser—snap a photo, drop a PDF, or tap the mic to ask by voice.
            Then forward the clean Hinglish summary to your family WhatsApp group in one tap.
          </p>
          <ul className="cl-points">
            <li><b>Photo or PDF, any lab</b><span>Works with Lal PathLabs, Thyrocare, 1mg or local clinic reports.</span></li>
            <li><b>Ask by voice</b><span>Tap the mic and ask in Hinglish, Hindi or English—no typing needed.</span></li>
            <li><b>1-tap family sharing</b><span>Forward a neat summary directly to parents or siblings on WhatsApp.</span></li>
          </ul>
          {WHATSAPP_HREF ? (
            <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className="cl-btn cl-btn-mint cl-btn-lg">Chat on WhatsApp</a>
          ) : (
            <Link href="/chat" className="cl-btn cl-btn-mint cl-btn-lg">Try ClarioAI on web</Link>
          )}
        </div>
      </section>

      {/* Web app / family library */}
      <section className="cl-section cl-wrap">
        <div className="cl-head">
          <h2>Every report, one place for the family.</h2>
          <p>Analyze reports for yourself, parents or kids, and keep every explanation easy to revisit.</p>
        </div>
        <LiveDemo />
      </section>

      {/* Coming soon: scans */}
      <section id="coming-soon" className="cl-section cl-wrap cl-split cl-soon">
        <div>
          <span className="cl-badge">Coming soon</span>
          <h2>Biomarker trends &amp; scan reports.</h2>
          <p className="cl-sub">
            Next up: automatic trend charts across months (sugar, thyroid, haemoglobin, Vitamin D),
            written MRI/CT/ultrasound report explainers, and a dedicated WhatsApp number.
          </p>
          <ul className="cl-chips cl-chips-row">
            {["Trend graphs", "MRI & CT reports", "Ultrasound", "WhatsApp bot"].map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
        <div className="cl-scan" aria-hidden="true">
          <div className="cl-scan-ring r1" /><div className="cl-scan-ring r2" /><div className="cl-scan-ring r3" />
          <div className="cl-scan-line" />
          <span className="cl-scan-tag">Roadmap</span>
        </div>
      </section>

      {/* Trust */}
      <section id="privacy" className="cl-privacy">
        <div className="cl-wrap cl-privacy-in cl-privacy-wide">
          <div>
            <h2>Built to explain, never to diagnose.</h2>
            <p>
              ClarioAI is a health literacy tool built to help patients ask better questions and understand
              what their lab numbers mean—never to replace a qualified doctor or give medical diagnoses.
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
        <p>Upload a photo or PDF now—completely free, no signup required to try.</p>
        <div className="cl-cta-row cl-center">
          <Link href="/chat" className="cl-btn cl-btn-mint cl-btn-lg">Explain a report free</Link>
          <Link href="/upload" className="cl-btn cl-btn-ghost cl-btn-lg">Structured analyzer</Link>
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
              <Link href="/chat">AI Chat</Link>
              <Link href="/upload">Analyze report</Link>
              <Link href="/documents">Saved reports</Link>
              <Link href="/dashboard">Overview</Link>
              <Link href="/privacy">Privacy</Link>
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
