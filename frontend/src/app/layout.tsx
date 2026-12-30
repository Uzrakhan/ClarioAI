import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClarioAI — Lab Report & Health Explainer",
  description:
    "Understand lab reports, written scan reports, and medicines in plain Hinglish, Hindi, or English — never a diagnosis.",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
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
