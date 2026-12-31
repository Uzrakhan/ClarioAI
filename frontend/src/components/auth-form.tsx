"use client";

import "./auth.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClarioMark } from "@/components/clario-logo";
import { Icon } from "@/components/icon";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { oauthErrorMessage } from "@/lib/oauth-messages";
import { safeRedirectPath } from "@/lib/safe-redirect";

type AuthFormProps = { mode: "login" | "signup" };

const NOT_CONFIGURED =
  "Sign-in isn't configured yet. Add the public Supabase settings to frontend/.env.local and restart the app.";

export function AuthForm({ mode }: AuthFormProps) {
  const isSignup = mode === "signup";
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("setup") === "required") {
      setError(NOT_CONFIGURED);
      return;
    }
    const oauthErr = oauthErrorMessage(params.get("oauth"));
    if (oauthErr) setError(oauthErr);
  }, []);

  async function signInWithGoogle() {
    if (!isSupabaseConfigured()) {
      setError(NOT_CONFIGURED);
      return;
    }
    setGooglePending(true);
    setError("");
    setInfo("");
    try {
      const next = safeRedirectPath(new URLSearchParams(window.location.search).get("next"));
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      if (next !== "/dashboard") callbackUrl.searchParams.set("next", next);

      const { error: err } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl.toString() },
      });
      if (err) {
        setError("We couldn't start Google sign-in right now. Try email sign-in below.");
        setGooglePending(false);
      }
    } catch {
      setError("We couldn't reach the sign-in service. Check your connection and try again.");
      setGooglePending(false);
    }
  }

  async function onSubmitEmail(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setError(NOT_CONFIGURED);
      return;
    }

    setPending(true);
    setError("");
    setInfo("");
    try {
      const supabase = createClient();
      if (isSignup) {
        const { data, error: err } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (err) {
          setError(err.message || "Could not create your account. Try again.");
          return;
        }
        if (data.session) {
          const next = safeRedirectPath(new URLSearchParams(window.location.search).get("next"));
          router.replace(next);
          router.refresh();
        } else {
          setInfo("Check your inbox and click the confirmation link to activate your ClarioAI account.");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (err) {
          setError("Incorrect email or password. Please check and try again.");
          return;
        }
        const next = safeRedirectPath(new URLSearchParams(window.location.search).get("next"));
        router.replace(next);
        router.refresh();
      }
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="au">
      <aside className="au-brand">
        <Link href="/" className="au-logo" aria-label="ClarioAI home">
          <span className="au-logo-mark"><ClarioMark size={19} /></span>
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

        <p className="au-brand-foot">ClarioAI is a health literacy tool, not a medical service.</p>
      </aside>

      <section className="au-pane">
        <div className="au-top">
          <Link href="/" className="au-back">Back to home</Link>
        </div>

        <div className="au-card">
          <span className="au-icon"><Icon name={isSignup ? "users" : "shield"} size={20} /></span>
          <h1>{isSignup ? "Create your free account" : "Welcome back"}</h1>
          <p className="au-copy">
            {isSignup
              ? "Save your family's lab reports and access ClarioAI anytime."
              : "Sign in to open your ClarioAI workspace and saved reports."}
          </p>

          <button
            type="button"
            className="au-google"
            onClick={() => void signInWithGoogle()}
            disabled={googlePending || pending}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.8-5H1.2v3.1A12 12 0 0 0 12 24Z" />
              <path fill="#FBBC05" d="M5.2 14.2a7.2 7.2 0 0 1 0-4.4V6.7H1.2a12 12 0 0 0 0 10.6l4-3.1Z" />
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.9 11.9 0 0 0 12 0 12 12 0 0 0 1.2 6.7l4 3.1c1-2.9 3.7-5 6.8-5Z" />
            </svg>
            {googlePending ? "Redirecting to Google…" : "Continue with Google"}
          </button>

          <div className="au-divider"><span>or continue with email</span></div>

          <form onSubmit={onSubmitEmail} noValidate>
            <label className="au-label" htmlFor="email">Email address</label>
            <input
              id="email"
              className="au-input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); }}
              required
            />

            <label className="au-label" htmlFor="password" style={{ marginTop: 14 }}>Password</label>
            <input
              id="password"
              className="au-input"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder={isSignup ? "At least 6 characters" : "Your password"}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              required
            />

            {error && <p className="au-error" role="alert">{error}</p>}
            {info && <p className="au-info" role="status">{info}</p>}

            <button className="au-btn" type="submit" disabled={pending || googlePending}>
              {pending ? (isSignup ? "Creating account…" : "Signing in…") : isSignup ? "Create account" : "Sign in"}
            </button>
          </form>

          <p className="au-switch">
            {isSignup ? "Already have an account?" : "New to ClarioAI?"}{" "}
            <Link href={isSignup ? "/login" : "/signup"}>{isSignup ? "Sign in" : "Create an account"}</Link>
          </p>
          <p className="au-switch" style={{ marginTop: 10 }}>
            Just want to test it first?{" "}
            <Link href="/chat">Try ClarioAI without signing in →</Link>
          </p>
        </div>

        <p className="au-legal">Explanations are for health literacy only. Always consult a qualified doctor.</p>
      </section>
    </main>
  );
}
