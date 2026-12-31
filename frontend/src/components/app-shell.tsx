"use client";

import "./dash.css";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClarioMark } from "@/components/clario-logo";
import { Icon } from "@/components/icon";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getWhatsAppHref } from "@/lib/whatsapp-link";

const chatIcon = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
  </svg>
);

type NavItem = { href: string; label: string; icon: string | ReactNode };

const nav: NavItem[] = [
  { href: "/chat", label: "Ask ClarioAI", icon: chatIcon },
  { href: "/upload", label: "Analyze report", icon: "folder" },
  { href: "/medicines", label: "Medicines", icon: "activity" },
  { href: "/documents", label: "Saved reports", icon: "file" },
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/patients", label: "Patients", icon: "users" },
];

const WHATSAPP_HREF = getWhatsAppHref("Hi ClarioAI");

function NavIcon({ icon, size }: { icon: NavItem["icon"]; size: number }) {
  return typeof icon === "string" ? <Icon name={icon as never} size={size} /> : <>{icon}</>;
}

function initialsFrom(label: string) {
  const parts = label.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return "ME";
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

export function AppShell({ children, flush }: { children: ReactNode; flush?: boolean } & Record<string, unknown>) {
  const pathname = usePathname();
  const router = useRouter();
  const [accountLabel, setAccountLabel] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    createClient().auth.getUser().then(({ data }) => {
      if (data.user) {
        setSignedIn(true);
        const name = (data.user.user_metadata?.full_name as string | undefined) || "";
        setAccountLabel(name || data.user.email || data.user.phone || "Signed in");
      } else {
        setSignedIn(false);
        setAccountLabel("");
      }
    }).catch(() => {});
  }, []);

  const active = nav.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
  const badgeInitials = signedIn ? initialsFrom(accountLabel) : "G";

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
        <Link href="/" className="ds-logo" aria-label="ClarioAI home">
          <span className="ds-logo-mark"><ClarioMark size={18} /></span>
          <span className="ds-logo-text">Clario<span>AI</span></span>
        </Link>

        <p className="ds-cap">Workspace</p>
        <nav className="ds-nav" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={"ds-link" + (active?.href === n.href ? " on" : "")} aria-current={active?.href === n.href ? "page" : undefined}>
              <NavIcon icon={n.icon} size={17} /> <span>{n.label}</span>
            </Link>
          ))}
        </nav>

        <div className="ds-side-bottom">
          {WHATSAPP_HREF ? (
            <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className="ds-wa">
              <strong>Ask on WhatsApp</strong>
              <span>Send a report photo and get it explained.</span>
            </a>
          ) : (
            <Link href="/upload" className="ds-wa">
              <strong>Analyze a report</strong>
              <span>Upload a PDF or photo for a structured breakdown.</span>
            </Link>
          )}
          {signedIn ? (
            <>
              <div className="ds-user">
                <span className="ds-avatar" aria-hidden="true">{badgeInitials}</span>
                <div>
                  <strong>Your account</strong>
                  <small>{accountLabel}</small>
                </div>
              </div>
              <button className="ds-out" onClick={signOut} disabled={signingOut}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <Link href="/login" className="ds-out" style={{ textDecoration: "none" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" /></svg>
              Sign in / Create account
            </Link>
          )}
        </div>
      </aside>

      <div className="ds-main">
        <header className="ds-top">
          <p className="ds-crumb">ClarioAI <span>/</span> <strong>{active?.label ?? "Workspace"}</strong></p>
          <div className="ds-top-right">
            <span className="ds-badge">Free · Hinglish / हिंदी / English</span>
            {signedIn ? (
              <span className="ds-avatar sm" aria-hidden="true">{badgeInitials}</span>
            ) : (
              <Link href="/login" style={{ fontSize: 13, fontWeight: 600, color: "#173d32", textDecoration: "none" }}>Sign in</Link>
            )}
          </div>
        </header>
        <div className={"ds-content" + (flush ? " flush" : "")}>{children}</div>
      </div>

      <nav className="ds-tabs" aria-label="Main">
        {nav.slice(0, 4).map((n) => (
          <Link key={n.href} href={n.href} className={active?.href === n.href ? "on" : ""}>
            <NavIcon icon={n.icon} size={19} />
            <span>{n.label.replace("Ask ClarioAI", "Ask AI").replace("Analyze report", "Analyze").replace("Saved reports", "Reports")}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
