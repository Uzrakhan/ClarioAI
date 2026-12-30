"use client";
import { useEffect, useRef, useState } from "react";
import { usePlaying } from "@/components/use-playing";

type L = "hing" | "en" | "hi";
const langs: { id: L; label: string }[] = [
  { id: "hing", label: "Hinglish" },
  { id: "en", label: "English" },
  { id: "hi", label: "हिंदी" },
];

/** Sample values only. */
const rows = [
  { name: "Haemoglobin", val: "10.8", unit: "g/dL", range: "12.0 – 15.5", flag: "LOW",
    ex: { hing: "Khoon mein oxygen le jaane wala hissa thoda kam hai, aksar iron ki kami se.", en: "The part of blood that carries oxygen is a little low, often from low iron.", hi: "खून में ऑक्सीजन ले जाने वाला हिस्सा थोड़ा कम है, अक्सर आयरन की कमी से।" } },
  { name: "White cells", val: "7,200", unit: "/µL", range: "4,000 – 11,000" },
  { name: "Platelets", val: "2.4", unit: "lakh", range: "1.5 – 4.1" },
  { name: "Fasting glucose", val: "118", unit: "mg/dL", range: "70 – 100", flag: "HIGH",
    ex: { hing: "Khaali pet sugar normal se thoda zyada hai.", en: "Fasting sugar is above the normal range.", hi: "खाली पेट शुगर सामान्य से थोड़ी ज़्यादा है।" } },
  { name: "LDL cholesterol", val: "142", unit: "mg/dL", range: "below 100", flag: "HIGH",
    ex: { hing: "Ye “bura” cholesterol hai, normal target se upar.", en: "This is the “bad” cholesterol, above the usual target.", hi: "यह “खराब” कोलेस्ट्रॉल है, सामान्य लक्ष्य से ऊपर।" } },
  { name: "Vitamin D", val: "14", unit: "ng/mL", range: "30 – 100", flag: "LOW",
    ex: { hing: "Vitamin D kaafi kam hai.", en: "Vitamin D is well below the usual range.", hi: "विटामिन D काफ़ी कम है।" } },
] as const;

const nudge: Record<L, string> = {
  hing: "Is hafte doctor se milein aur sugar, cholesterol aur Vitamin D ke baare mein poochhein.",
  en: "See a doctor this week and ask about sugar, cholesterol and Vitamin D.",
  hi: "इस हफ़्ते डॉक्टर से मिलिए और शुगर, कोलेस्ट्रॉल व विटामिन D के बारे में पूछिए।",
};

export function ReportDemo() {
  const [shown, setShown] = useState<number>(rows.length);
  const [lang, setLang] = useState<L>("hing");
  const ticks = useRef<number>(rows.length);
  const { ref, playing, reduced } = usePlaying<HTMLDivElement>();

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      ticks.current += 1;
      setShown((s) => (s < rows.length ? s + 1 : s));
      // after rows are in, rotate language every ~4.5s
      if (ticks.current > rows.length + 4 && ticks.current % 10 === 0) {
        setLang((l) => langs[(langs.findIndex((x) => x.id === l) + 1) % langs.length].id);
      }
    }, 450);
    return () => window.clearInterval(id);
  }, [playing]);

  const count = reduced ? rows.length : shown;
  const pick = (id: L) => { setLang(id); ticks.current = rows.length + 5; };

  return (
    <div className="cl-report" ref={ref}>
      <div className="cl-report-top">
        <div><strong>Complete blood count + sugar + lipids</strong><small>Sample report · 12 Nov 2026</small></div>
        <div className="cl-lang" role="tablist" aria-label="Explanation language">
          {langs.map((l) => (
            <button key={l.id} role="tab" aria-selected={lang === l.id} className={lang === l.id ? "on" : ""} onClick={() => pick(l.id)}>{l.label}</button>
          ))}
        </div>
      </div>

      <ul className="cl-rows">
        {rows.slice(0, count).map((r) => {
          const flag = "flag" in r ? r.flag : undefined;
          return (
            <li key={r.name} className={flag ? `flagged ${flag.toLowerCase()}` : ""}>
              <div className="cl-row-main">
                <span className="cl-row-name">{r.name}</span>
                <span className="cl-row-val"><b>{r.val}</b> {r.unit}</span>
                <span className="cl-row-range">{r.range}</span>
                <span className="cl-row-tag">{flag ?? "Normal"}</span>
              </div>
              {"ex" in r && <p lang={lang === "hi" ? "hi" : "en"}>{r.ex[lang]}</p>}
            </li>
          );
        })}
      </ul>

      {count === rows.length && <div className="cl-nudge">🩺 <span lang={lang === "hi" ? "hi" : "en"}>{nudge[lang]}</span></div>}
    </div>
  );
}