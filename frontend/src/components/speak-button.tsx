"use client";

import { useEffect, useState } from "react";

function cleanForSpeech(raw: string): string {
  return raw
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/^[-*•]\s+/gm, "")
    .replace(/[🩺🔴🟡✅📸🎙️👋🧹👍]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestVoice(voices: SpeechSynthesisVoice[], language: string): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  if (language === "hindi") {
    return (
      voices.find((v) => v.lang.toLowerCase() === "hi-in") ??
      voices.find((v) => v.lang.toLowerCase().startsWith("hi")) ??
      voices.find((v) => v.lang.toLowerCase() === "en-in") ??
      null
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === "en-in") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    null
  );
}

const speakerIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M19 5a9 9 0 0 1 0 14" />
  </svg>
);

const stopIcon = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </svg>
);

export function SpeakButton({
  text,
  language = "hinglish",
  className,
}: {
  text: string;
  language?: string;
  className?: string;
}) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported || !text.trim()) return null;

  function toggleSpeak() {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }

    synth.cancel();
    const cleaned = cleanForSpeech(text);
    if (!cleaned) return;

    const utterance = new SpeechSynthesisUtterance(cleaned);
    const hasDevanagari = /[\u0900-\u097F]/.test(cleaned);
    const targetLang = hasDevanagari ? "hindi" : language;
    const voice = pickBestVoice(synth.getVoices(), targetLang);
    if (voice) utterance.voice = voice;
    utterance.lang = targetLang === "hindi" ? "hi-IN" : "en-IN";
    utterance.rate = 0.96;

    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    setSpeaking(true);
    synth.speak(utterance);
  }

  return (
    <button
      type="button"
      className={className}
      onClick={toggleSpeak}
      aria-label={speaking ? "Stop reading aloud" : "Listen to explanation"}
      title={speaking ? "Stop audio" : "Listen aloud"}
    >
      {speaking ? stopIcon : speakerIcon} {speaking ? "Stop" : "Listen"}
    </button>
  );
}
