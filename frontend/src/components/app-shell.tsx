"use client";

import "./dash.css";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const nav = [
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/patients", label: "Patients", icon: "users" },
  { href: "/documents", label: "Documents", icon: "file" },
  { href: "/upload", label: "Add report", icon: "folder" },
] as const;

// TODO: replace with your real WhatsApp Business number
const WHATSAPP = "https://wa.me/91XXXXXXXXXX?text=Hi";

function maskPhone(p: string) {
  const last4 = p.slice(-4);
  const cc = p.slice(0, Math.max(0, p.length - 10));
  return `${cc ? "+" + cc + " " : ""}••••• ${last4}`;
}

/**
 * Shared frame for every signed-in page: dark green sidebar, top bar, mobile tab bar.
 * Extra props are accepted so older call sites keep compiling.
 */
export function AppShell({ children }: { children: ReactNode } & Record<string, unknown>) {
  const pathname = usePathname();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    createClient().auth.getUser().then(({ data }) => setPhone(data.user?.phone ?? ""));
  }, []);

  const active = nav.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));

  async function signOut() {
    setSigningOut(true);
    try {
      if (isSupabaseConfigured()) await createClient().auth.signOut();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="ds">
      <aside className="ds-side">
        <Link href="/dashboard" className="ds-logo" aria-label="ClarioAI overview">
          <span className="ds-logo-mark"><Icon name="activity" size={16} strokeWidth={2.2} /></span>
          <span className="ds-logo-text">Clario<span>AI</span></span>
        </Link>

        <p className="ds-cap">Workspace</p>
        <nav className="ds-nav" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={"ds-link" + (active?.href === n.href ? " on" : "")} aria-current={active?.href === n.href ? "page" : undefined}>
              <Icon name={n.icon} size={17} /> <span>{n.label}</span>
            </Link>
          ))}
        </nav>

        <div className="ds-side-bottom">
          <a href={WHATSAPP} className="ds-wa">
            <strong>Ask on WhatsApp</strong>
            <span>Send a report photo and get it explained.</span>
          </a>
          <div className="ds-user">
            <span className="ds-avatar" aria-hidden="true">ME</span>
            <div>
              <strong>Your account</strong>
              <small>{phone ? maskPhone(phone) : "Signed in"}</small>
            </div>
          </div>
          <button className="ds-out" onClick={signOut} disabled={signingOut}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>

      <div className="ds-main">
        <header className="ds-top">
          <p className="ds-crumb">ClarioAI <span>/</span> <strong>{active?.label ?? "Workspace"}</strong></p>
          <div className="ds-top-right">
            <span className="ds-badge">Preview · sample data</span>
            <span className="ds-avatar sm" aria-hidden="true">ME</span>
          </div>
        </header>
        <div className="ds-content">{children}</div>
      </div>

      <nav className="ds-tabs" aria-label="Main">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className={active?.href === n.href ? "on" : ""}>
            <Icon name={n.icon} size={19} />
            <span>{n.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}