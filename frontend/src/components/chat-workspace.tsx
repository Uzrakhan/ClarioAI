"use client";

import "./chat.css";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { buildWhatsAppShareUrl, SAMPLE_REPORT_TEXT } from "@/lib/report-store";

type Lang = "hinglish" | "english" | "hindi" | "auto";
type Attachment = { id: string; name: string; mime: string; data: string; preview?: string; bytes: number };
type Msg = { id: string; role: "user" | "assistant"; text: string; files?: Attachment[] };
type Problem = { kind: "auth" | "other"; text: string };

const LANGS: { id: Lang; label: string }[] = [
  { id: "hinglish", label: "Hinglish" },
  { id: "english", label: "English" },
  { id: "hindi", label: "हिंदी" },
];

const CHAT_STORAGE_KEY = "clarioai_chat_messages_v1";
const MAX_FILES = 3;
const MAX_PDF_BYTES = 3 * 1024 * 1024;
const MAX_TOTAL_BYTES = 3.5 * 1024 * 1024;

const SUGGESTIONS = [
  "Explain this report in simple words",
  "Which values are out of range?",
  "What should I ask my doctor?",
  "Is anything here urgent?",
];

const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
const kb = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/* ---------- icons ---------- */
const I = {
  clip: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L13.5 3a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6L15 7.5" /></svg>,
  mic: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 19v3M8 22h8" /></svg>,
  send: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>,
  stop: <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>,
  x: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  doc: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>,
  copy: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>,
  share: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>,
  spark: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.2L20 11l-5.8 1.8L12 19l-2.2-6.2L4 11l5.8-1.8L12 3z" /></svg>,
  plus: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>,
  logo: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>,
};

/* ---------- file handling ---------- */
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

/* ---------- tiny safe markdown (bold, bullets, numbered lists, paragraphs) ---------- */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*([-*•])\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*•])\s+/, ""));
      blocks.push(<ul key={k++}>{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ul>);
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      blocks.push(<ol key={k++}>{items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ol>);
    } else {
      const para: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) para.push(lines[i++]);
      blocks.push(<p key={k++}>{para.map((t, n) => <span key={n}>{n > 0 && <br />}{inline(t)}</span>)}</p>);
    }
  }
  return <>{blocks}</>;
}

/* ---------- component ---------- */
export function ChatWorkspace() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [language, setLanguage] = useState<Lang>("hinglish");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState("");

  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const dragDepth = useRef(0);

  // Restore saved chat thread & prefill from /chat?prompt=...
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Msg[];
        if (Array.isArray(saved) && saved.length > 0) setMessages(saved);
      }
    } catch {
      // ignore storage read issues
    }
    const p = new URLSearchParams(window.location.search).get("prompt");
    if (p) { setInput(p.slice(0, 500)); areaRef.current?.focus(); }
  }, []);

  // Persist text history to localStorage (strip large base64 payloads)
  useEffect(() => {
    if (busy) return;
    try {
      const compact = messages.slice(-20).map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        files: m.files?.map(({ id, name, mime, bytes }) => ({ id, name, mime, bytes, data: "" })),
      }));
      if (compact.length === 0) window.localStorage.removeItem(CHAT_STORAGE_KEY);
      else window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore quota errors
    }
  }, [messages, busy]);

  // Auto-grow textarea
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [input]);

  // Keep newest text in view while streaming
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 180) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => () => {
    abortRef.current?.abort();
    mediaRecorderRef.current?.stop();
  }, []);

  const allFiles = useMemo(() => messages.flatMap((m) => m.files ?? []), [messages]);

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
          if (file.size > MAX_PDF_BYTES) { setNotice(`${file.name} is larger than ${kb(MAX_PDF_BYTES)}. Try a smaller PDF or a photo of the pages.`); continue; }
          next.push({ id: uid(), name: file.name, mime: "application/pdf", data: await toBase64(file), bytes: file.size });
        } else if (isImg) {
          const c = await compressImage(file);
          next.push({ id: uid(), name: file.name || "photo.jpg", mime: "image/jpeg", data: c.data, preview: c.preview, bytes: c.bytes });
        } else {
          setNotice("Only PDF, JPG, PNG or WebP files are supported.");
        }
      } catch {
        setNotice(`Couldn't read ${file.name}. If it's an iPhone HEIC photo, try a JPG or take a screenshot.`);
      }
    }
    if (incoming.length > room) setNotice(`Only ${MAX_FILES} files per message. Extra files were skipped.`);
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
      setNotice("Voice recording isn't supported in this browser. Please type your question instead.");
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

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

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
          setNotice("Could not reach the transcription service. Check your connection.");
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

  async function run(history: Msg[]) {
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const aid = uid();
    setMessages([...history, { id: aid, role: "assistant", text: "" }]);
    setBusy(true);
    setProblem(null);

    // Only the newest upload with actual data is re-sent; older ones are mentioned by name.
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
        body: JSON.stringify({ language, messages: payload }),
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
        setProblem({ kind: p.kind ?? "other", text: p.text ?? "We couldn't reach ClarioAI. Check your connection and try again." });
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function send(override?: string) {
    const text = (override ?? input).trim();
    if ((!text && !attachments.length) || busy) return;
    const total = attachments.reduce((a, f) => a + f.bytes, 0);
    if (total > MAX_TOTAL_BYTES) { setNotice(`Files total ${kb(total)}. Please keep them under ${kb(MAX_TOTAL_BYTES)}.`); return; }
    const user: Msg = {
      id: uid(),
      role: "user",
      text: text || "Please explain this report in simple words.",
      files: attachments.length ? attachments : undefined,
    };
    setInput("");
    setAttachments([]);
    setNotice("");
    await run([...messages, user]);
  }

  async function trySampleReport() {
    if (busy) return;
    await send(`Please explain this sample lab report simply:\n\n${SAMPLE_REPORT_TEXT}`);
  }

  function newChat() {
    abortRef.current?.abort();
    setMessages([]);
    setInput("");
    setAttachments([]);
    setProblem(null);
    setNotice("");
    try { window.localStorage.removeItem(CHAT_STORAGE_KEY); } catch { /* ignore */ }
  }

  async function copy(m: Msg) {
    try {
      await navigator.clipboard.writeText(m.text);
      setCopied(m.id);
      setTimeout(() => setCopied(""), 1500);
    } catch { /* clipboard unavailable */ }
  }

  const empty = messages.length === 0;
  const lastIsUser = messages.length > 0 && messages[messages.length - 1].role === "user";

  return (
    <div
      className="cw"
      onDragEnter={(e) => { if (e.dataTransfer.types.includes("Files")) { dragDepth.current++; setDragging(true); } }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); dragDepth.current = 0; setDragging(false); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
    >
      <section className="cw-main" aria-label="Chat with ClarioAI">
        <header className="cw-head">
          <div>
            <h1>Ask ClarioAI</h1>
            <p>Explains your reports in plain language · Free to use</p>
          </div>
          <div className="cw-head-right">
            <div className="cw-lang" role="radiogroup" aria-label="Reply language">
              {LANGS.map((l) => (
                <button key={l.id} role="radio" aria-checked={language === l.id} className={language === l.id ? "on" : ""} onClick={() => setLanguage(l.id)}>{l.label}</button>
              ))}
            </div>
            <button className="cw-new" onClick={newChat} disabled={empty && !input && !attachments.length}>{I.plus} <span>New chat</span></button>
          </div>
        </header>

        <div className="cw-scroll" ref={scrollRef}>
          {empty ? (
            <div className="cw-empty">
              <span className="cw-empty-logo">{I.logo}</span>
              <h2>What would you like to understand?</h2>
              <p>Upload a lab report as a PDF or photo, speak your question by mic, or try a sample report right now.</p>
              <button className="cw-upload" onClick={() => fileRef.current?.click()}>
                <span className="cw-upload-ico">{I.doc}</span>
                <span><strong>Upload a lab report</strong><small>PDF, JPG or PNG · drag and drop or paste works too</small></span>
              </button>
              <div className="cw-empty-actions">
                <button type="button" className="cw-sample-btn" onClick={() => void trySampleReport()}>
                  {I.spark} Try with a sample blood report
                </button>
                <Link href="/upload" className="cw-sample-btn">
                  Structured report breakdown →
                </Link>
              </div>
              <div className="cw-sugg">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => { setInput(s); areaRef.current?.focus(); }}>{s}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="cw-thread" role="log" aria-live="polite">
              {messages.map((m, idx) => {
                const streaming = busy && idx === messages.length - 1 && m.role === "assistant";
                return m.role === "user" ? (
                  <div key={m.id} className="cw-row user">
                    <div className="cw-bubble user">
                      {m.files && m.files.length > 0 && (
                        <div className="cw-files">
                          {m.files.map((f) => (
                            <span key={f.id} className="cw-file">
                              {f.preview ? <img src={f.preview} alt="" /> : <i>{I.doc}</i>}
                              <b>{f.name}</b>
                            </span>
                          ))}
                        </div>
                      )}
                      <p>{m.text}</p>
                    </div>
                  </div>
                ) : (
                  <div key={m.id} className="cw-row">
                    <span className="cw-avatar">{I.logo}</span>
                    <div className="cw-bubble ai">
                      {m.text ? <Markdown text={m.text} /> : <span className="cw-typing" aria-label="ClarioAI is reading"><i /><i /><i /></span>}
                      {m.text && !streaming && (
                        <div className="cw-msg-actions">
                          <button className="cw-copy" onClick={() => copy(m)}>{I.copy} {copied === m.id ? "Copied" : "Copy"}</button>
                          <a
                            className="cw-copy"
                            href={buildWhatsAppShareUrl(m.text)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {I.share} Share on WhatsApp
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {problem && (
                <div className="cw-problem" role="alert">
                  <span>{problem.text}</span>
                  {problem.kind === "auth" ? (
                    <Link href="/login?next=/chat">Sign in</Link>
                  ) : lastIsUser ? (
                    <button onClick={() => run(messages)}>Try again</button>
                  ) : null}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="cw-composer-wrap">
          <div className="cw-composer-box">
            {notice && <p className="cw-notice" role="status">{notice}</p>}

            {attachments.length > 0 && (
              <div className="cw-attach">
                {attachments.map((f) => (
                  <span key={f.id} className="cw-chip">
                    {f.preview ? <img src={f.preview} alt="" /> : <i>{I.doc}</i>}
                    <span><b>{f.name}</b><small>{f.mime === "application/pdf" ? "PDF" : "Image"} · {kb(f.bytes)}</small></span>
                    <button onClick={() => setAttachments((c) => c.filter((x) => x.id !== f.id))} aria-label={`Remove ${f.name}`}>{I.x}</button>
                  </span>
                ))}
              </div>
            )}

            <div className="cw-input">
              <input ref={fileRef} type="file" hidden multiple accept="application/pdf,image/jpeg,image/png,image/webp,image/*" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
              <button className="cw-icon-btn" onClick={() => fileRef.current?.click()} aria-label="Attach a report" title="Attach a PDF or photo">{I.clip}</button>
              <button
                className={"cw-icon-btn" + (recording ? " rec" : "")}
                onClick={() => void toggleVoiceRecording()}
                disabled={busy || transcribing}
                aria-label={recording ? "Stop recording" : "Ask by voice"}
                title={recording ? "Click to stop recording" : "Speak in Hinglish, Hindi or English"}
              >
                {I.mic}
              </button>
              <textarea
                ref={areaRef}
                rows={1}
                value={input}
                placeholder={
                  recording
                    ? "Listening… click the mic again when done"
                    : transcribing
                      ? "Converting your voice to text…"
                      : attachments.length
                        ? "Ask something about this report, or just press send"
                        : "Ask about a report, a test or a health term"
                }
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
                onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
                aria-label="Message"
                maxLength={4000}
              />
              {busy ? (
                <button className="cw-send stop" onClick={() => abortRef.current?.abort()} aria-label="Stop">{I.stop}</button>
              ) : (
                <button className="cw-send" onClick={() => send()} disabled={!input.trim() && !attachments.length} aria-label="Send">{I.send}</button>
              )}
            </div>
          </div>
          <p className="cw-disclaimer">ClarioAI explains reports in plain language and is not a substitute for a doctor. For emergencies call 112.</p>
        </div>

        {dragging && <div className="cw-drop"><div>Drop your report here<small>PDF, JPG or PNG</small></div></div>}
      </section>

      <aside className="cw-rail" aria-label="Conversation details">
        <section>
          <h3>Reports in this chat</h3>
          {allFiles.length === 0 ? (
            <p className="cw-rail-empty">None yet. Add a PDF or photo to get started.</p>
          ) : (
            <ul className="cw-rail-files">
              {allFiles.map((f) => (
                <li key={f.id}>{f.preview ? <img src={f.preview} alt="" /> : <i>{I.doc}</i>}<span><b>{f.name}</b><small>{f.mime === "application/pdf" ? "PDF" : "Image"} · {kb(f.bytes)}</small></span></li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3>Try asking</h3>
          <div className="cw-rail-q">
            {["What does low haemoglobin mean?", "Is my fasting sugar 118 normal?", "Which tests should I repeat?", "Explain this like I'm 12"].map((q) => (
              <button key={q} onClick={() => { setInput(q); areaRef.current?.focus(); }}>{q}</button>
            ))}
          </div>
        </section>

        <section className="cw-rail-note">
          <h3>Good photos help</h3>
          <ul>
            <li>Lay the page flat in good light</li>
            <li>Include the reference ranges</li>
            <li>One page per photo, text not cut off</li>
          </ul>
        </section>

        <section className="cw-rail-urgent">
          <h3>Urgent symptoms?</h3>
          <p>Chest pain, trouble breathing or sudden weakness need care now. Call 112 or go to the nearest hospital.</p>
        </section>
      </aside>
    </div>
  );
}
