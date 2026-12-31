import type { NextConfig } from "next";
import { resolve } from "node:path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: resolve("."),
  outputFileTracingIncludes: {
    "/api/chat": ["./src/data/indian-medicines.json.gz"],
    "/api/analyze-report": ["./src/data/indian-medicines.json.gz"],
    "/api/medicines": ["./src/data/indian-medicines.json.gz"],
    "/medicines": ["./src/data/indian-medicines.json.gz"],
    "/medicines/[slug]": ["./src/data/indian-medicines.json.gz"],
    "/sitemap.xml": ["./src/data/indian-medicines.json.gz"],
  },
};

export default nextConfig;
