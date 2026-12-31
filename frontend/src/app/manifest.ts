import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ClarioAI - Lab Report & Health Explainer",
    short_name: "ClarioAI",
    description:
      "Understand lab reports and medicines in plain Hinglish, Hindi, or English, built for Indian families, never a diagnosis.",
    start_url: "/chat",
    display: "standalone",
    background_color: "#f6f7f4",
    theme_color: "#0b1c15",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/clario-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
