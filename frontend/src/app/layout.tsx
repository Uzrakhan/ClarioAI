import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth-provider";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ClarioAI - Free Lab Report & Medicine Explainer in Hinglish, Hindi & English",
    template: "%s",
  },
  description:
    "Upload any Indian lab report PDF, phone photo, or medicine strip and get a plain-language explanation in Hinglish, Hindi, or English, with abnormal flags, trend charts, and doctor questions. Free, never a diagnosis.",
  keywords: [
    "blood report kaise samjhe",
    "lab report explainer ai india",
    "cbc report meaning in hindi",
    "thyroid report kaise dekhe",
    "indian medicine salt lookup",
    "clarioai",
  ],
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "ClarioAI",
    title: "ClarioAI - Your Lab Report, Explained Simply in Hinglish, Hindi & English",
    description:
      "Free Indian health literacy tool: understand blood tests, written ultrasound reports, and 11,500+ Indian medicines in plain words.",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "ClarioAI - Free Lab Report & Medicine Explainer (Hinglish / हिंदी / English)",
    description:
      "Upload any lab report PDF or phone photo to understand what your numbers mean and what to ask your doctor.",
  },
  icons: {
    icon: [
      { url: "/clario-icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/clario-icon.svg",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ClarioAI",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1c15",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
