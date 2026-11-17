"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Self-playing product demo (no video file).
 * A tiny scripted timeline: `scene` picks the screen, `t` is ms elapsed in that
 * scene, and every visual detail is derived from those two numbers.
 * It pauses when off-screen / tab hidden, and shows a static final frame
 * for people who prefer reduced motion.
 */

const SCENE_MS = 4800;
const TICK_MS = 80;

const scenes = [
  { label: "Pick a person", hint: "Every family member gets their own profile." },
  { label: "Add a document", hint: "Drop a report into the right person's library." },
  { label: "Find it again", hint: "Search the library whenever you need a record." },
];

const patients = [
  { name: "Asha Sharma", rel: "Myself", docs: 5, initials: "AS" },
  { name: "Ravi Sharma", rel: "Father", docs: 3, initials: "RS" },
  { name: "Mira Sharma", rel: "Mother", docs: 2, initials: "MS" },
];

const docs = [
  { name: "cbc_report_nov2026.pdf", meta: "Blood test · just now", fresh: true },
  { name: "lipid_profile_aug2026.pdf", meta: "Blood test · 14 Aug" },
  { name: "thyroid_panel_jun2026.pdf", meta: "Blood test · 02 Jun" },
  { name: "discharge_summary_2025.pdf", meta: "Hospital · 21 Dec" },
];

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

function FileGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  );
}

function Tick() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

export function LiveDemo() {
  const [scene, setScene] = useState(0);
  const [t, setT] = useState(0);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);

    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    if (root.current) io.observe(root.current);

    return () => {
      mq.removeEventListener("change", onChange);
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    if (reduced || !visible) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setT((prev) => {
        const next = prev + TICK_MS;
        if (next >= SCENE_MS) {
          setScene((s) => (s + 1) % scenes.length);
          return 0;
        }
        return next;
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [reduced, visible]);

  const go = (i: number) => {
    setScene(i);
    setT(0);
  };

  // With reduced motion, show the finished frame of the chosen scene.
  const time = reduced ? SCENE_MS : t;

  // Scene 0
  const picked = time > 1500 ? 1 : -1;
  // Scene 1
  const progress = clamp((time - 900) / 1900);
  const added = progress >= 1;
  // Scene 2
  const query = "cbc".slice(0, clamp(Math.floor((time - 1600) / 280), 0, 3));
  const rows = docs.filter((d) => d.name.toLowerCase().includes(query));

  const titles = ["Patients", "Add document", "Ravi's documents"];

  return (
    <div className="cl-demo" ref={root}>
      <div className="cl-window" role="img" aria-label="Animated preview: choose a patient, add a document, then search the library">
        <div className="cl-window-bar">
          <span className="cl-dots"><i /><i /><i /></span>
          <span className="cl-window-title">ClarioAI preview</span>
          <span className="cl-sample">Sample data</span>
        </div>

        <div className="cl-app">
          <aside className="cl-app-side" aria-hidden="true">
            <span className="cl-app-logo" />
            {["Dashboard", "Patients", "Documents"].map((n, i) => (
              <span key={n} className={"cl-app-nav" + (i === (scene === 0 ? 1 : 2) ? " on" : "")}>{n}</span>
            ))}
          </aside>

          <div className="cl-app-main" key={scene}>
            <h3 className="cl-app-title">{titles[scene]}</h3>

            {scene === 0 && (
              <div className="cl-pgrid">
                {patients.map((p, i) => (
                  <div key={p.name} className={"cl-pcard" + (picked === i ? " sel" : "")}>
                    <span className="cl-pavatar">{p.initials}</span>
                    <strong>{p.name}</strong>
                    <small>{p.rel} · {p.docs} documents</small>
                    {picked === i && <span className="cl-pcheck"><Tick /></span>}
                  </div>
                ))}
              </div>
            )}

            {scene === 1 && (
              <div className="cl-drop">
                <p className="cl-drop-for">Adding to <b>Ravi Sharma</b></p>
                {time > 500 && (
                  <div className="cl-file">
                    <span className="cl-file-ico"><FileGlyph /></span>
                    <div>
                      <strong>cbc_report_nov2026.pdf</strong>
                      <div className="cl-bar"><i style={{ width: `${progress * 100}%` }} /></div>
                    </div>
                    <span className={"cl-file-state" + (added ? " ok" : "")}>
                      {added ? <><Tick /> Added</> : `${Math.round(progress * 100)}%`}
                    </span>
                  </div>
                )}
                {!(time > 500) && <p className="cl-drop-hint">Drop a report here</p>}
              </div>
            )}

            {scene === 2 && (
              <div>
                <div className="cl-search">
                  <span>{query || "Search documents"}</span>
                  {time > 1600 && time < SCENE_MS && <i className="cl-caret" />}
                </div>
                <ul className="cl-list">
                  {rows.map((d) => (
                    <li key={d.name} className={d.fresh ? "fresh" : ""}>
                      <span className="cl-file-ico"><FileGlyph /></span>
                      <div><strong>{d.name}</strong><small>{d.meta}</small></div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="cl-steps" role="tablist" aria-label="Demo steps">
        {scenes.map((s, i) => (
          <button
            key={s.label}
            role="tab"
            aria-selected={scene === i}
            className={"cl-step" + (scene === i ? " on" : "")}
            onClick={() => go(i)}
          >
            <span className="cl-step-bar"><i style={{ width: scene === i ? `${(reduced ? 1 : t / SCENE_MS) * 100}%` : i < scene ? "100%" : "0%" }} /></span>
            <strong>{s.label}</strong>
            <small>{s.hint}</small>
          </button>
        ))}
      </div>
    </div>
  );
}