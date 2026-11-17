"use client";
import { useEffect, useState } from "react";
import { usePlaying } from "@/components/use-playing";

type Ev = { at: number; side: "in" | "out"; kind?: "doc" | "voice"; text: string; time: string; typingFrom?: number };

/** Simulated conversations (sample data). Edit the text freely. */
const scripts: Record<"report" | "followup", Ev[]> = {
  report: [
    { at: 700, side: "out", kind: "doc", text: "blood_report.pdf", time: "9:41" },
    { at: 3200, typingFrom: 1700, side: "in", text: "Namaste! 👋 Maine aapki report padh li. Haemoglobin thoda kam hai (10.8) aur fasting sugar thoda zyada (118). Baaki values normal hain.", time: "9:41" },
    { at: 6200, side: "out", text: "Haemoglobin kam kyun hota hai?", time: "9:42" },
    { at: 8400, typingFrom: 6900, side: "in", text: "Aksar iron ki kami se. Palak, dal aur gud madad karte hain. Ek baar doctor se zaroor poochhiye. 🩺", time: "9:42" },
  ],
  followup: [
    { at: 600, side: "out", kind: "voice", text: "0:07", time: "6:15" },
    { at: 3000, typingFrom: 1500, side: "in", text: "Aapne poochha: kya sugar ki dawai leni chahiye? Ye main nahi bata sakta, ye doctor decide karte hain. Unse poochhiye: “Mera fasting sugar 118 hai, kya aur test chahiye?”", time: "6:15" },
    { at: 6000, side: "out", text: "Family group mein bhej sakta hoon?", time: "6:16" },
    { at: 7800, typingFrom: 6500, side: "in", text: "Bilkul. Ye ek simple summary hai, aap ise family ke saath share kar sakte hain. 🙏", time: "6:16" },
  ],
};

export function WhatsAppDemo({ script = "report", label = "ClarioAI" }: { script?: "report" | "followup"; label?: string }) {
  const evs = scripts[script];
  const end = evs[evs.length - 1].at + 4200;
  const [t, setT] = useState(0);
  const { ref, playing, reduced } = usePlaying<HTMLDivElement>();

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setT((p) => (p + 100 > end ? 0 : p + 100));
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, end]);

  const time = reduced ? end : t;
  const shown = evs.filter((e) => e.at <= time);
  const typing = evs.some((e) => e.typingFrom !== undefined && time >= e.typingFrom && time < e.at);

  return (
    <div className="cl-phone" ref={ref} role="img" aria-label="Simulated WhatsApp chat: a lab report is sent and ClarioAI explains it in Hinglish">
      <div className="cl-phone-notch" />
      <div className="cl-chat-head">
        <span className="cl-chat-av">C</span>
        <div><strong>{label}</strong><small>{typing ? "typing…" : "online"}</small></div>
      </div>
      <div className="cl-chat">
        {shown.map((e) => (
          <div key={e.at} className={`cl-bub ${e.side}`}>
            {e.kind === "doc" && (
              <div className="cl-bub-doc"><span>PDF</span><div><b>{e.text}</b><small>2 pages · lab report</small></div></div>
            )}
            {e.kind === "voice" && (
              <div className="cl-bub-voice"><i />{Array.from({ length: 22 }, (_, n) => <b key={n} style={{ height: 4 + ((n * 7) % 13) }} />)}<small>{e.text}</small></div>
            )}
            {!e.kind && <p>{e.text}</p>}
            <time>{e.time}{e.side === "out" && " ✓✓"}</time>
          </div>
        ))}
        {typing && <div className="cl-bub in cl-typing"><span /><span /><span /></div>}
      </div>
      <div className="cl-chat-input"><span>Message</span></div>
    </div>
  );
}