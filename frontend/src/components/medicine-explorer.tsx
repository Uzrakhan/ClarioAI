"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { IndianMedicine } from "@/lib/medicine-db";

const QUICK_SEARCHES = [
  "Dolo 650",
  "Pan-D",
  "Azithral 500",
  "Augmentin 625",
  "Shelcal 500",
  "Ascoril LS",
  "Montair LC",
  "Thyronorm",
  "Paracetamol",
  "Pantoprazole",
];

export function MedicineExplorer({
  initialPopular,
  totalIndexed,
}: {
  initialPopular: IndianMedicine[];
  totalIndexed: number;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IndianMedicine[]>(initialPopular);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(initialPopular);
      setLoading(false);
      return;
    }

    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/medicines?q=${encodeURIComponent(trimmed)}&limit=18`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { results?: IndianMedicine[] };
        if (Array.isArray(data.results)) setResults(data.results);
      } catch {
        // ignore abort/network hiccup
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, initialPopular]);

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="ds-card" style={{ padding: "20px 22px" }}>
        <label htmlFor="med-search" style={{ display: "block", fontSize: 13, fontWeight: 650, marginBottom: 8 }}>
          Search {totalIndexed.toLocaleString("en-IN")} Indian medicines by brand name, salt, or use
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input
            id="med-search"
            type="search"
            className="input"
            style={{ flex: 1, minWidth: 240, height: 44, borderRadius: 12, fontSize: 15 }}
            placeholder="e.g. Pan-D, Azithral 500, Dolo 650, Paracetamol, Acidity…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {query && (
            <button type="button" className="button button-secondary" onClick={() => setQuery("")}>
              Clear
            </button>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 12 }}>
          {QUICK_SEARCHES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuery(q)}
              style={{
                padding: "5px 11px",
                borderRadius: 99,
                border: "1px solid #d5dfd7",
                background: query.toLowerCase() === q.toLowerCase() ? "#173d32" : "#f5f8f5",
                color: query.toLowerCase() === q.toLowerCase() ? "#fff" : "#3a4c42",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {q}
            </button>
          ))}
        </div>
      </section>

      <section className="ds-card">
        <div className="ds-card-head">
          <div>
            <h2>{query.trim() ? `Matches for "${query.trim()}"` : "Popular Indian medicines"}</h2>
            <p>
              {loading
                ? "Searching Indian medicine database…"
                : `${results.length} ${results.length === 1 ? "medicine" : "medicines"} shown · Verified salt composition & side effects`}
            </p>
          </div>
          <Link href="/upload" className="ds-more">
            Have a photo? Scan prescription →
          </Link>
        </div>

        {results.length === 0 && !loading ? (
          <div style={{ textAlign: "center", padding: "36px 16px" }}>
            <p style={{ margin: "0 0 8px", fontWeight: 600 }}>No exact match found for &ldquo;{query}&rdquo;</p>
            <p style={{ margin: "0 0 16px", color: "#6b786f", fontSize: 14 }}>
              Try searching by the active salt printed on the strip, or ask ClarioAI directly in Chat.
            </p>
            <Link
              href={`/chat?prompt=${encodeURIComponent(`Please explain what the medicine "${query}" is used for in simple Hinglish.`)}`}
              className="button button-primary"
            >
              Ask ClarioAI about &ldquo;{query}&rdquo;
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: 12,
              padding: "16px 18px 20px",
            }}
          >
            {results.map((med) => (
              <article
                key={med.slug}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  padding: "15px 16px",
                  border: "1px solid #e2e8df",
                  borderRadius: 13,
                  background: "#fbfcfa",
                }}
              >
                <div>
                  <Link
                    href={`/medicines/${med.slug}`}
                    style={{ fontSize: 15, fontWeight: 650, color: "#122019", textDecoration: "none" }}
                  >
                    {med.name}
                  </Link>
                  <div style={{ marginTop: 4, fontSize: 12.5, fontWeight: 600, color: "#285b49" }}>
                    Salt: {med.composition}
                  </div>
                </div>

                {med.uses && (
                  <p style={{ margin: 0, fontSize: 13, color: "#4d5c53", lineHeight: 1.5 }}>
                    <strong>Uses:</strong> {med.uses.slice(0, 140)}{med.uses.length > 140 ? "…" : ""}
                  </p>
                )}

                <div style={{ marginTop: "auto", paddingTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Link href={`/medicines/${med.slug}`} className="button button-secondary" style={{ fontSize: 12.5, padding: "6px 11px" }}>
                    Details &amp; substitutes
                  </Link>
                  <Link
                    href={`/chat?prompt=${encodeURIComponent(`Explain ${med.name} (${med.composition}) in simple Hinglish: what is it generally used for, common side effects, and what should I ask my doctor?`)}`}
                    className="button button-primary"
                    style={{ fontSize: 12.5, padding: "6px 11px" }}
                  >
                    Explain in Hinglish
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="ds-fine">
        Medicine salt data is sourced from open Indian pharmaceutical datasets for health literacy only. Never start,
        stop, or substitute a medicine without consulting your doctor or pharmacist.
      </p>
    </div>
  );
}
