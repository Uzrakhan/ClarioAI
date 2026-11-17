"use client";

import "./auth.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { OtpInput } from "@/components/otp-input";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { safeRedirectPath } from "@/lib/safe-redirect";

type AuthFormProps = { mode: "login" | "signup" };

const COUNTRY_CODE = "+91";
const RESEND_SECONDS = 60; // Supabase allows one SMS per number per 60s by default
const NOT_CONFIGURED =
  "Sign-in isn't configured yet. Add the public Supabase settings to frontend/.env.local and restart the app.";

/** Accepts "98765 43210", "+91 98765 43210", "09876543210" etc. Returns 10 digits or "". */
function normalizeIndianMobile(input: string) {
  let d = input.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : "";
}

const pretty = (d: string) => `${COUNTRY_CODE} ${d.slice(0, 5)} ${d.slice(5)}`;

export function AuthForm({ mode }: AuthFormProps) {
  const isSignup = mode === "signup";
  const router = useRouter();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [raw, setRaw] = useState("");
  const [mobile, setMobile] = useState(""); // validated 10 digits
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [otpKey, setOtpKey] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("setup") === "required") setError(NOT_CONFIGURED);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  async function sendCode(digits: string) {
    if (!isSupabaseConfigured()) {
      setError(NOT_CONFIGURED);
      return false;
    }
    setPending(true);
    setError("");
    try {
      const { error: err } = await createClient().auth.signInWithOtp({
        phone: COUNTRY_CODE + digits,
        options: { shouldCreateUser: isSignup, channel: "sms" },
      });
      if (err) {
        const msg = err.message.toLowerCase();
        if (!isSignup && (msg.includes("signups not allowed") || msg.includes("not found"))) {
          setError("We couldn't find an account with this number. Create an account first.");
        } else if (msg.includes("rate") || err.status === 429) {
          setError("Too many attempts. Please wait a minute and try again.");
        } else {
          setError("We couldn't send the code. Check the number and try again.");
        }
        return false;
      }
      setCooldown(RESEND_SECONDS);
      return true;
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function onSubmitPhone(e: React.FormEvent) {
    e.preventDefault();
    const digits = normalizeIndianMobile(raw);
    if (!digits) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setMobile(digits);
    if (await sendCode(digits)) {
      setOtpKey((k) => k + 1);
      setStep("otp");
    }
  }

  async function resend() {
    if (cooldown > 0 || pending) return;
    if (await sendCode(mobile)) setOtpKey((k) => k + 1);
  }

  async function verify(token: string) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const { error: err } = await createClient().auth.verifyOtp({
        phone: COUNTRY_CODE + mobile,
        token,
        type: "sms",
      });
      if (err) {
        setError("That code is incorrect or has expired. Try again or request a new code.");
        setOtpKey((k) => k + 1); // clears the boxes
        setPending(false);
        return;
      }
      const next = safeRedirectPath(new URLSearchParams(window.location.search).get("next"));
      router.replace(next);
      router.refresh();
    } catch {
      setError("We couldn't verify the code. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <main className="au">
      <aside className="au-brand">
        <Link href="/" className="au-logo" aria-label="ClarioAI home">
          <span className="au-logo-mark"><Icon name="activity" size={17} strokeWidth={2.2} /></span>
          <span className="au-logo-text">Clario<span>AI</span></span>
        </Link>

        <div className="au-brand-body">
          <h2>Your report, explained simply in your language.</h2>
          <ul>
            <li><Icon name="check" size={15} /> Photo or PDF of any lab report</li>
            <li><Icon name="check" size={15} /> Plain answers in Hinglish, Hindi or English</li>
            <li><Icon name="check" size={15} /> Always points you to a doctor, never a diagnosis</li>
          </ul>
        </div>

        <p className="au-brand-foot">Product preview. Please don&apos;t upload real medical records yet.</p>
      </aside>

      <section className="au-pane">
        <div className="au-top">
          <Link href="/" className="au-back">Back to home</Link>
        </div>

        <div className="au-card">
          {step === "phone" ? (
            <form onSubmit={onSubmitPhone} noValidate>
              <span className="au-icon"><Icon name={isSignup ? "users" : "shield"} size={20} /></span>
              <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
              <p className="au-copy">
                {isSignup
                  ? "Enter your mobile number. We'll text you a 6-digit code to verify it."
                  : "Enter your mobile number and we'll text you a 6-digit sign-in code."}
              </p>

              <label className="au-label" htmlFor="phone">Mobile number</label>
              <div className={"au-phone" + (error && step === "phone" ? " invalid" : "")}>
                <span className="au-cc" aria-hidden="true">🇮🇳 {COUNTRY_CODE}</span>
                <input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={raw}
                  onChange={(e) => { setRaw(e.target.value); setError(""); }}
                  aria-describedby="phone-help"
                  aria-invalid={!!error}
                  autoFocus
                />
              </div>
              <p className="au-help" id="phone-help">We&apos;ll only use this number to verify it&apos;s you.</p>

              {error && <p className="au-error" role="alert">{error}</p>}

              <button className="au-btn" type="submit" disabled={pending || raw.replace(/\D/g, "").length < 10}>
                {pending ? "Sending code…" : "Send code"}
              </button>

              <p className="au-switch">
                {isSignup ? "Already have an account?" : "New to ClarioAI?"}{" "}
                <Link href={isSignup ? "/login" : "/signup"}>{isSignup ? "Sign in" : "Create an account"}</Link>
              </p>
              <p className="au-fine">Standard SMS charges from your carrier may apply.</p>
            </form>
          ) : (
            <div>
              <button className="au-change" type="button" onClick={() => { setStep("phone"); setError(""); }}>
                ← Change number
              </button>
              <span className="au-icon"><Icon name="shield" size={20} /></span>
              <h1>Enter the 6-digit code</h1>
              <p className="au-copy">We sent a code by SMS to <b>{pretty(mobile)}</b>.</p>

              <OtpInput key={otpKey} disabled={pending} invalid={!!error} onComplete={verify} />

              <div aria-live="polite" className="au-status">
                {pending ? "Verifying…" : ""}
              </div>
              {error && <p className="au-error" role="alert">{error}</p>}

              <p className="au-resend">
                Didn&apos;t get it?{" "}
                {cooldown > 0 ? (
                  <span>Resend in 0:{String(cooldown).padStart(2, "0")}</span>
                ) : (
                  <button type="button" onClick={resend} disabled={pending}>Resend code</button>
                )}
              </p>
            </div>
          )}
        </div>

        <p className="au-legal">By continuing you confirm you&apos;re using a product preview, not a medical service.</p>
      </section>
    </main>
  );
}