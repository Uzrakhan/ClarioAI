"use client";
import { useEffect, useState } from "react";

const words = ["Hinglish", "हिंदी", "English"];

/** Headline word that cycles through languages. All words are stacked so the layout never jumps. */
export function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % words.length), 2600);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="cl-rw">
      {words.map((w, n) => (
        <span key={w} className={n === i ? "on" : ""} aria-hidden={n !== i} lang={w === "हिंदी" ? "hi" : "en"}>{w}</span>
      ))}
    </span>
  );
}