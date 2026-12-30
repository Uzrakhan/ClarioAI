"use client";

import "./chat.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { buildWhatsAppShareUrl, SAMPLE_REPORT_TEXT } from "@/lib/report-store";

type Lang = "auto" | "hinglish" | "english" | "hindi";
type Attachment = { id: string; name: string; mime: string; data: string; preview?: string; bytes: number };
type Msg = { id: string; role: "user" | "assistant"; text: string; displayText?: string; files?: Attachment[] };
type Thread = { id: string; title: string; updatedAt: number; messages: Msg[] };
type Problem = { kind: "auth" | "other"; text: string };

const LANGS: { id: Lang; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "hinglish", label: "Hinglish" },
  { id: "english", label: "English" },
  { id: "hindi", label: "हिंदी" },
];

const THREADS_KEY = "clarioai_chat_threads_v2";
const MAX_THREADS = 25;
const MAX_FILES = 3;
const MAX_PDF_BYTES = 3 * 1024 * 1024;
const MAX_TOTAL_BYTES = 3.5 * 1024 * 1024;

const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const kb = (b: number) =>
  b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

function titleFromMessage(text: string, files?: Attachment[]) {
  if (files && files.length > 0) return files[0].name.slice(0, 42);
  const firstLine = text.replace(/\s+/g, " ").trim();
  if (firstLine.toLowerCase().includes("sample lab report")) return "Sample blood report";
  return firstLine.slice(0, 42) + (firstLine.length > 42 ? "…" : "");
}

function initialsFrom(label: string) {
  const parts = label.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return "ME";
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

/* ---------- icons ---------- */
const I = {
  logo: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>,
  sidebar: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></svg>,
  plus: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>,
  clip: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L13.5 3a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6L15 7.5" /></svg>,
  mic: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 19v3M8 22h8" /></svg>,
  send: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>,
  stop: <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" /></svg>,
  x: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  trash: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>,
  doc: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>,
  copy: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>,
  share: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>,
  retry: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>,
  chat: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></svg>,
  folder: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>,
  grid: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>,
  spark: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.2L20 11l-5.8 1.8L12 19l-2.2-6.2L4 11l5.8-1.8L12 3z" /></svg>,
  out: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>,
};

/* ---------- file helpers ---------- */
function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

async function compressImage(file: File) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const url = canvas.toDataURL("image/jpeg", 0.82);
  const data = url.split(",")[1];
  return { data, preview: url, bytes: Math.round(data.length * 0.75) };
}

/* ---------- clean markdown renderer ---------- */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*#{1,3}\s+/.test(line)) {
      blocks.push(<h4 key={k++}>{inline(line.replace(/^\s*#{1,3}\s+/, ""))}</h4>);
      i++;
    } else if (/^\s*([-*•])\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•])\s+/.test(lines[i])) {
        items.push(lines[i++].replace(/^\s*([-*•])\s+/, ""));
      }
      blocks.push(<ul key={k++}>{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ul>);
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      }
      blocks.push(<ol key={k++}>{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ol>);
    } else if (line.trim().startsWith("🩺")) {
      blocks.push(<div key={k++} className="cg-callout">{inline(line.trim())}</div>);
      i++;
    } else {
      const para: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\s*([-*•]|\d+[.)]|#{1,3})\s+/.test(lines[i]) &&
        !lines[i].trim().startsWith("🩺")
      ) {
        para.push(lines[i++]);
      }
      blocks.push(
        <p key={k++}>
          {para.map((t, n) => (
            <span key={n}>{n > 0 && <br />}{inline(t)}</span>
          ))}
        </p>,
      );
    }
  }
  return <>{blocks}</>;
}

/* ---------- main component ---------- */
export function ChatWorkspace() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState(false);

  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);

  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [language, setLanguage] = useState<Lang>("hinglish");
  const [switchedLang, setSwitchedLang] = useState<Lang | null>(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState("");

  const [userName, setUserName] = useState("");
  const [userLabel, setUserLabel] = useState("");
  const [signedIn, setSignedIn] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const dragDepth = useRef(0);

  // Load auth info + saved threads + ?prompt=
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(THREADS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Thread[];
        if (Array.isArray(parsed)) setThreads(parsed);
      }
    } catch { /* ignore */ }

    const p = new URLSearchParams(window.location.search).get("prompt");
    if (p) {
      setInput(p.slice(0, 500));
      setTimeout(() => areaRef.current?.focus(), 50);
    }

    if (isSupabaseConfigured()) {
      createClient().auth.getUser().then(({ data }) => {
        if (data.user) {
          setSignedIn(true);
          const full = (data.user.user_metadata?.full_name as string | undefined) || "";
          const first = full.split(/\s+/)[0] || "";
          setUserName(first);
          setUserLabel(full || data.user.email || data.user.phone || "Account");
        }
      }).catch(() => {});
    }
  }, []);

  // Persist threads safely (strip large base64 data)
  function persistThreads(nextThreads: Thread[]) {
    setThreads(nextThreads);
    try {
      const compact = nextThreads.slice(0, MAX_THREADS).map((t) => ({
        ...t,
        messages: t.messages.slice(-24).map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          displayText: m.displayText,
          files: m.files?.map(({ id, name, mime, bytes }) => ({ id, name, mime, bytes, data: "" })),
        })),
      }));
      window.localStorage.setItem(THREADS_KEY, JSON.stringify(compact));
    } catch { /* ignore quota errors */ }
  }

  // Sync active thread into list once streaming finishes
  useEffect(() => {
    if (busy || messages.length === 0) return;
    const tid = activeId ?? uid();
    if (!activeId) setActiveId(tid);
    const firstUser = messages.find((m) => m.role === "user");
    const title = firstUser ? titleFromMessage(firstUser.text, firstUser.files) : "New chat";
    setThreads((prev) => {
      const existing = prev.find((t) => t.id === tid);
      const updated: Thread = {
        id: tid,
        title: existing?.title || title,
        updatedAt: Date.now(),
        messages,
      };
      const next = [updated, ...prev.filter((t) => t.id !== tid)].slice(0, MAX_THREADS);
      try {
        const compact = next.map((t) => ({
          ...t,
          messages: t.messages.slice(-24).map((m) => ({
            id: m.id,
            role: m.role,
            text: m.text,
            files: m.files?.map(({ id, name, mime, bytes }) => ({ id, name, mime, bytes, data: "" })),
          })),
        }));
        window.localStorage.setItem(THREADS_KEY, JSON.stringify(compact));
      } catch { /* ignore */ }
      return next;
    });
  }, [messages, busy, activeId]);

  // Auto-grow textarea without showing a scrollbar until max height
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextH = Math.min(el.scrollHeight, 160);
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > 160 ? "auto" : "hidden";
  }, [input]);

  // Auto-scroll smoothly when messages stream
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  useEffect(() => () => {
    abortRef.current?.abort();
    mediaRecorderRef.current?.stop();
  }, []);

  async function addFiles(list: FileList | File[]) {
    setNotice("");
    const incoming = Array.from(list);
    const room = MAX_FILES - attachments.length;
    if (room <= 0) { setNotice(`You can add up to ${MAX_FILES} files per message.`); return; }
    const next: Attachment[] = [];
    for (const file of incoming.slice(0, room)) {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      const isImg = file.type.startsWith("image/");
      try {
        if (isPdf) {
          if (file.size > MAX_PDF_BYTES) {
            setNotice(`${file.name} is larger than ${kb(MAX_PDF_BYTES)}. Try a photo of the pages.`);
            continue;
          }
          next.push({ id: uid(), name: file.name, mime: "application/pdf", data: await toBase64(file), bytes: file.size });
        } else if (isImg) {
          const c = await compressImage(file);
          next.push({ id: uid(), name: file.name || "report-photo.jpg", mime: "image/jpeg", data: c.data, preview: c.preview, bytes: c.bytes });
        } else {
          setNotice("Only PDF, JPG, PNG or WebP files are supported.");
        }
      } catch {
        setNotice(`Couldn't read ${file.name}. Try a JPG/PNG screenshot or PDF.`);
      }
    }
    if (next.length) setAttachments((cur) => [...cur, ...next]);
  }

  async function toggleVoiceRecording() {
    setNotice("");
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Voice input isn't supported in this browser. Type your question instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 500) return;
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "voice.webm");
          const res = await fetch("/api/transcribe", { method: "POST", body: form });
          const data = (await res.json().catch(() => null)) as { text?: string; error?: string } | null;
          if (!res.ok || !data?.text) {
            setNotice(data?.error || "Could not transcribe voice note. Please try again.");
            return;
          }
          setInput((prev) => (prev ? `${prev} ${data.text}` : data.text!));
          areaRef.current?.focus();
        } catch {
          setNotice("Could not reach the transcription service.");
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setNotice("Microphone permission was denied. Allow mic access to ask by voice.");
    }
  }

  async function run(history: Msg[], langOverride?: Lang) {
    const activeLang = langOverride ?? language;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const aid = uid();
    setMessages([...history, { id: aid, role: "assistant", text: "" }]);
    setBusy(true);
    setProblem(null);
    setSwitchedLang(null);

    const latest = [...history].reverse().find((m) => m.files?.some((f) => Boolean(f.data)));
    const payload = history.map((m) => ({
      role: m.role,
      content: m.files && m !== latest ? `${m.text}\n[Earlier attachment: ${m.files.map((f) => f.name).join(", ")}]` : m.text,
      attachments:
        m === latest
          ? m.files!.filter((f) => Boolean(f.data)).map(({ mime, data, name }) => ({ mime, data, name }))
          : undefined,
    }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: activeLang, messages: payload }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        const text = j?.error as string | undefined;
        if (res.status === 401) throw { kind: "auth", text: "Please sign in to chat with ClarioAI." };
        throw { kind: "other", text: text ?? "Something went wrong. Please try again." };
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMessages((cur) => cur.map((m) => (m.id === aid ? { ...m, text: acc } : m)));
      }
      if (!acc.trim()) throw { kind: "other", text: "ClarioAI didn't send a reply. Please try again." };
    } catch (e) {
      if (ctrl.signal.aborted) {
        setMessages((cur) => cur.filter((m) => !(m.id === aid && !m.text)));
      } else {
        const p = e as Partial<Problem>;
        setMessages((cur) => cur.filter((m) => !(m.id === aid && !m.text)));
        setProblem({ kind: p.kind ?? "other", text: p.text ?? "We couldn't reach ClarioAI. Please try again." });
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function send(override?: string, displayOverride?: string, langOverride?: Lang) {
    const text = (override ?? input).trim();
    if ((!text && !attachments.length) || busy) return;
    const total = attachments.reduce((a, f) => a + f.bytes, 0);
    if (total > MAX_TOTAL_BYTES) {
      setNotice(`Files total ${kb(total)}. Please keep them under ${kb(MAX_TOTAL_BYTES)}.`);
      return;
    }
    const user: Msg = {
      id: uid(),
      role: "user",
      text: text || "Please explain this lab report in simple words.",
      displayText: displayOverride,
      files: attachments.length ? attachments : undefined,
    };
    setInput("");
    setAttachments([]);
    setNotice("");
    await run([...messages, user], langOverride);
  }

  function handleLanguageChange(nextLang: Lang) {
    if (nextLang === language) return;
    setLanguage(nextLang);
    if (messages.length > 0 && nextLang !== "auto") {
      setSwitchedLang(nextLang);
    } else {
      setSwitchedLang(null);
    }
  }

  async function translateLastReply(targetLang: Exclude<Lang, "auto">) {
    if (busy) return;
    const label = LANGS.find((l) => l.id === targetLang)?.label ?? targetLang;
    setLanguage(targetLang);
    setSwitchedLang(null);
    await send(
      `Please translate and explain your last response clearly in ${label}. Keep all medical values and doctor advice accurate.`,
      `Explain last reply in ${label}`,
      targetLang,
    );
  }

  function startNewChat() {
    abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setInput("");
    setAttachments([]);
    setProblem(null);
    setNotice("");
    setMobileDrawer(false);
    setTimeout(() => areaRef.current?.focus(), 40);
  }

  function openThread(t: Thread) {
    abortRef.current?.abort();
    setActiveId(t.id);
    setMessages(t.messages);
    setProblem(null);
    setNotice("");
    setMobileDrawer(false);
  }

  function removeThread(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    const next = threads.filter((t) => t.id !== id);
    persistThreads(next);
    if (activeId === id) startNewChat();
  }

  async function regenerateLast() {
    if (busy || messages.length === 0) return;
    const trimmed = messages[messages.length - 1].role === "assistant" ? messages.slice(0, -1) : messages;
    if (trimmed.length === 0) return;
    await run(trimmed);
  }

  async function copy(m: Msg) {
    try {
      await navigator.clipboard.writeText(m.text);
      setCopied(m.id);
      setTimeout(() => setCopied(""), 1500);
    } catch { /* ignore */ }
  }

  async function signOut() {
    try {
      if (isSupabaseConfigured()) await createClient().auth.signOut();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const empty = messages.length === 0;
  const lastIsUser = messages.length > 0 && messages[messages.length - 1].role === "user";

  const composer = (
    <div className="cg-composer">
      <div className="cg-box">
        {notice && <p className="cg-notice" role="status">{notice}</p>}

        {attachments.length > 0 && (
          <div className="cg-attach">
            {attachments.map((f) => (
              <span key={f.id} className="cg-chip">
                {f.preview ? <img src={f.preview} alt="" /> : <i>{I.doc}</i>}
                <span>
                  <b>{f.name}</b>
                  <small>{f.mime === "application/pdf" ? "PDF" : "Photo"} · {kb(f.bytes)}</small>
                </span>
                <button type="button" onClick={() => setAttachments((c) => c.filter((x) => x.id !== f.id))} aria-label={`Remove ${f.name}`}>
                  {I.x}
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="cg-input-row">
          <div className="cg-tools-left">
            <input
              ref={fileRef}
              type="file"
              hidden
              multiple
              accept="application/pdf,image/jpeg,image/png,image/webp,image/*"
              onChange={(e) => {
                if (e.target.files) void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="cg-tool-btn"
              onClick={() => fileRef.current?.click()}
              aria-label="Upload a lab report PDF or photo"
              title="Upload report (PDF or photo)"
            >
              {I.clip}
            </button>
            <button
              type="button"
              className={"cg-tool-btn" + (recording ? " rec" : "")}
              onClick={() => void toggleVoiceRecording()}
              disabled={busy || transcribing}
              aria-label={recording ? "Stop voice recording" : "Ask by voice"}
              title={recording ? "Stop recording" : "Speak in Hinglish, Hindi or English"}
            >
              {I.mic}
            </button>
          </div>

          <textarea
            ref={areaRef}
            rows={1}
            value={input}
            placeholder={
              recording
                ? "Listening… tap the mic again when done"
                : transcribing
                  ? "Converting your voice to text…"
                  : attachments.length
                    ? "Ask about this report, or press Enter…"
                    : "Upload a lab report or ask anything…"
            }
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                void addFiles(e.clipboardData.files);
              }
            }}
            aria-label="Message ClarioAI"
            maxLength={4000}
          />

          <div className="cg-tools-right">
            {busy ? (
              <button type="button" className="cg-send stop" onClick={() => abortRef.current?.abort()} aria-label="Stop generating">
                {I.stop}
              </button>
            ) : (
              <button
                type="button"
                className="cg-send"
                onClick={() => void send()}
                disabled={!input.trim() && !attachments.length}
                aria-label="Send message"
              >
                {I.send}
              </button>
            )}
          </div>
        </div>
      </div>

      {!empty && (
        <p className="cg-foot">
          ClarioAI explains lab reports in plain language and never diagnoses. For emergencies call 112.
        </p>
      )}
    </div>
  );

  return (
    <div
      className={"cg" + (sidebarOpen ? "" : " collapsed")}
      onDragEnter={(e) => { if (e.dataTransfer.types.includes("Files")) { dragDepth.current++; setDragging(true); } }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); dragDepth.current = 0; setDragging(false); if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files); }}
    >
      {/* Mobile overlay */}
      {mobileDrawer && <div className="cg-backdrop" onClick={() => setMobileDrawer(false)} />}

      {/* Left ChatGPT/Gemini Sidebar */}
      <aside className={"cg-side" + (mobileDrawer ? " open" : "")} aria-label="Chat history and navigation">
        <div className="cg-side-top">
          <Link href="/" className="cg-brand" aria-label="ClarioAI home">
            <span className="cg-brand-mark">{I.logo}</span>
            <span className="cg-brand-text">Clario<span>AI</span></span>
          </Link>
          <button
            type="button"
            className="cg-side-toggle"
            onClick={() => {
              if (window.innerWidth <= 900) setMobileDrawer(false);
              else setSidebarOpen(false);
            }}
            aria-label="Collapse sidebar"
            title="Close sidebar"
          >
            {I.sidebar}
          </button>
        </div>

        <button type="button" className="cg-new-btn" onClick={startNewChat}>
          {I.plus} <span>New chat</span>
        </button>

        <div className="cg-history">
          <p className="cg-sec-label">Recent chats</p>
          {threads.length === 0 ? (
            <p className="cg-history-empty">Your conversations will appear here.</p>
          ) : (
            <ul>
              {threads.map((t) => (
                <li key={t.id} className={t.id === activeId ? "on" : ""}>
                  <button type="button" className="cg-thread-btn" onClick={() => openThread(t)}>
                    {I.chat}
                    <span>{t.title}</span>
                  </button>
                  <button
                    type="button"
                    className="cg-thread-del"
                    onClick={(e) => removeThread(t.id, e)}
                    aria-label={`Delete ${t.title}`}
                    title="Delete chat"
                  >
                    {I.trash}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="cg-side-foot">
          <nav className="cg-side-links" aria-label="Workspace links">
            <Link href="/upload">{I.folder} Structured analyzer</Link>
            <Link href="/documents">{I.doc} Saved reports</Link>
            <Link href="/dashboard">{I.grid} Overview</Link>
          </nav>

          <div className="cg-account">
            {signedIn ? (
              <>
                <span className="cg-avatar">{initialsFrom(userLabel)}</span>
                <span className="cg-account-name">{userLabel}</span>
                <button type="button" className="cg-out-btn" onClick={() => void signOut()} title="Sign out" aria-label="Sign out">
                  {I.out}
                </button>
              </>
            ) : (
              <Link href="/login?next=/chat" className="cg-signin-link">
                Sign in / Create free account
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Main Full-Bleed Chat Canvas */}
      <main className="cg-main">
        <header className="cg-topbar">
          <div className="cg-top-left">
            <button
              type="button"
              className={"cg-icon-top" + (sidebarOpen ? " mobile-only" : "")}
              onClick={() => {
                if (window.innerWidth <= 900) setMobileDrawer((v) => !v);
                else setSidebarOpen(true);
              }}
              aria-label="Open sidebar"
              title="Open sidebar"
            >
              {I.sidebar}
            </button>
            <div className="cg-title-wrap">
              {!sidebarOpen && (
                <span className="cg-top-brand">
                  <span className="cg-top-brand-mark">{I.logo}</span>
                  <strong>Clario<span>AI</span></strong>
                </span>
              )}
              <span className="cg-model-tag">
                <i className="cg-dot" aria-hidden="true" />
                Lab Report Assistant
              </span>
            </div>
          </div>

          <div className="cg-top-right">
            <div className="cg-lang" role="radiogroup" aria-label="Reply language">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={language === l.id}
                  className={language === l.id ? "on" : ""}
                  onClick={() => handleLanguageChange(l.id)}
                >
                  {l.label}
                </button>
              ))}
            </div>
            {!empty && (
              <button type="button" className="cg-icon-top" onClick={startNewChat} title="New chat" aria-label="New chat">
                {I.plus}
              </button>
            )}
          </div>
        </header>

        {switchedLang && switchedLang !== "auto" && !empty && (
          <div className="cg-lang-banner" role="status">
            <span>
              Next replies will be in <strong>{LANGS.find((l) => l.id === switchedLang)?.label}</strong>.
            </span>
            <button type="button" onClick={() => void translateLastReply(switchedLang)} disabled={busy}>
              Translate last reply to {LANGS.find((l) => l.id === switchedLang)?.label}
            </button>
            <button
              type="button"
              className="cg-lang-dismiss"
              onClick={() => setSwitchedLang(null)}
              aria-label="Dismiss"
            >
              {I.x}
            </button>
          </div>
        )}

        {empty ? (
          <div className="cg-empty-shell">
            <div className="cg-center-stage">
              <div className="cg-center-inner">
                <div className="cg-hero">
                  <span className="cg-hero-pill">
                    {I.logo}
                    <span>Private · Plain language · Never diagnoses</span>
                  </span>
                  <h1>
                    {userName ? `Hi ${userName}, what report can I explain?` : "What report can I explain today?"}
                  </h1>
                  <p>
                    Upload a blood test PDF or photo, or tap the mic—chat in{" "}
                    <b>{language === "auto" ? "Hinglish, Hindi or English" : LANGS.find((l) => l.id === language)?.label}</b>{" "}
                    and switch anytime.
                  </p>
                </div>

                {composer}

                <div className="cg-quick-grid">
                  <button
                    type="button"
                    className="cg-qcard primary"
                    onClick={() =>
                      void send(
                        `Please explain this sample lab report simply:\n\n${SAMPLE_REPORT_TEXT}`,
                        "Explain sample blood report (CBC + Sugar + Lipids + Vitamin D)",
                      )
                    }
                  >
                    <span className="cg-qico">{I.spark}</span>
                    <span>
                      <strong>Try sample blood report</strong>
                      <small>See a live breakdown of CBC, sugar &amp; Vitamin D</small>
                    </span>
                  </button>
                  <button type="button" className="cg-qcard" onClick={() => fileRef.current?.click()}>
                    <span className="cg-qico">{I.doc}</span>
                    <span>
                      <strong>Upload your PDF or photo</strong>
                      <small>Works with any Indian lab report</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="cg-qcard"
                    onClick={() => void send("What does low haemoglobin (10.8 g/dL) mean?")}
                  >
                    <span className="cg-qico">{I.chat}</span>
                    <span>
                      <strong>Low haemoglobin (10.8)</strong>
                      <small>Understand common causes &amp; next steps</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="cg-qcard"
                    onClick={() => void send("My fasting blood sugar is 118 mg/dL. What should I ask my doctor?")}
                  >
                    <span className="cg-qico">{I.folder}</span>
                    <span>
                      <strong>Fasting sugar 118 mg/dL</strong>
                      <small>Get smart questions for your doctor visit</small>
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <footer className="cg-empty-foot">
              ClarioAI explains lab reports in plain language and never diagnoses. For medical emergencies call 112.
            </footer>
          </div>
        ) : (
          <>
            <div className="cg-scroll" ref={scrollRef}>
              <div className="cg-thread" role="log" aria-live="polite">
                {messages.map((m, idx) => {
                  const isLast = idx === messages.length - 1;
                  const streaming = busy && isLast && m.role === "assistant";
                  return m.role === "user" ? (
                    <div key={m.id} className="cg-turn user">
                      <div className="cg-user-bubble">
                        {m.files && m.files.length > 0 && (
                          <div className="cg-user-files">
                            {m.files.map((f) => (
                              <span key={f.id} className="cg-user-file">
                                {f.preview ? <img src={f.preview} alt="" /> : <i>{I.doc}</i>}
                                <b>{f.name}</b>
                              </span>
                            ))}
                          </div>
                        )}
                        <p>{m.displayText ?? m.text}</p>
                      </div>
                    </div>
                  ) : (
                    <div key={m.id} className="cg-turn ai">
                      <span className="cg-ai-mark">{I.logo}</span>
                      <div className="cg-ai-body">
                        {m.text ? (
                          <Markdown text={m.text} />
                        ) : (
                          <span className="cg-typing" aria-label="ClarioAI is thinking">
                            <i /><i /><i />
                          </span>
                        )}
                        {m.text && !streaming && (
                          <div className="cg-actions">
                            <button type="button" onClick={() => void copy(m)}>
                              {I.copy} {copied === m.id ? "Copied" : "Copy"}
                            </button>
                            <a href={buildWhatsAppShareUrl(m.text)} target="_blank" rel="noopener noreferrer">
                              {I.share} Share on WhatsApp
                            </a>
                            {isLast && (
                              <>
                                <button type="button" onClick={() => void regenerateLast()}>
                                  {I.retry} Regenerate
                                </button>
                                {(["hinglish", "english", "hindi"] as const)
                                  .filter((l) => l !== language)
                                  .map((l) => (
                                    <button key={l} type="button" onClick={() => void translateLastReply(l)}>
                                      In {LANGS.find((x) => x.id === l)?.label}
                                    </button>
                                  ))}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {problem && (
                  <div className="cg-problem" role="alert">
                    <span>{problem.text}</span>
                    {problem.kind === "auth" ? (
                      <Link href="/login?next=/chat">Sign in</Link>
                    ) : lastIsUser ? (
                      <button type="button" onClick={() => void run(messages)}>Try again</button>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            <div className="cg-bottom-dock">{composer}</div>
          </>
        )}

        {dragging && (
          <div className="cg-drop">
            <div>
              Drop your lab report anywhere
              <small>PDF, JPG, PNG or WebP</small>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
