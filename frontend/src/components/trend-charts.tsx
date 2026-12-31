"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { buildBiomarkerTrends, type BiomarkerSeries } from "@/lib/biomarker-trends";
import type { AnalyzedReport } from "@/lib/report-store";

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function pointColor(flag: string) {
  if (flag === "high") return "#b83728";
  if (flag === "low") return "#b76917";
  return "#1d6b47";
}

function Sparkline({ series }: { series: BiomarkerSeries }) {
  const W = 280;
  const H = 86;
  const padX = 18;
  const padY = 14;

  const vals = series.points.map((p) => p.value);
  if (series.refMin !== null) vals.push(series.refMin);
  if (series.refMax !== null) vals.push(series.refMax);

  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const span = Math.max(rawMax - rawMin, Math.abs(rawMax) * 0.15, 1);
  const yMin = rawMin - span * 0.18;
  const yMax = rawMax + span * 0.18;

  const xAt = (idx: number) =>
    series.points.length === 1
      ? W / 2
      : padX + (idx / (series.points.length - 1)) * (W - padX * 2);
  const yAt = (v: number) => H - padY - ((v - yMin) / (yMax - yMin)) * (H - padY * 2);

  const coords = series.points.map((p, idx) => ({
    ...p,
    x: xAt(idx),
    y: yAt(p.value),
  }));

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${H - padY} L ${coords[0].x.toFixed(1)} ${H - padY} Z`
      : "";

  const refBandTop = series.refMax !== null ? yAt(series.refMax) : padY;
  const refBandBottom = series.refMin !== null ? yAt(series.refMin) : H - padY;
  const hasRefBand = series.refMin !== null || series.refMax !== null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: "100%", height: 86, display: "block", overflow: "visible" }}
      role="img"
      aria-label={`${series.label} trend chart`}
    >
      {hasRefBand && (
        <rect
          x={padX}
          y={Math.max(padY, Math.min(refBandTop, refBandBottom))}
          width={W - padX * 2}
          height={Math.max(4, Math.abs(refBandBottom - refBandTop))}
          rx={4}
          fill="#e7f3ec"
          opacity={0.75}
        />
      )}
      {areaPath && <path d={areaPath} fill="rgba(29, 107, 71, 0.08)" />}
      {coords.length >= 2 && (
        <path
          d={linePath}
          fill="none"
          stroke="#173d32"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {coords.map((c) => (
        <g key={`${c.reportId}-${c.x}`}>
          <circle cx={c.x} cy={c.y} r={4.5} fill="#fff" stroke={pointColor(c.flag)} strokeWidth={2.5} />
          <text
            x={c.x}
            y={H - 1}
            textAnchor="middle"
            fontSize="9.5"
            fill="#7b8981"
          >
            {shortDate(c.date)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function BiomarkerTrendCharts({
  reports,
  hideFilter = false,
  title = "Biomarker trends",
}: {
  reports: AnalyzedReport[];
  hideFilter?: boolean;
  title?: string;
}) {
  const people = useMemo(
    () => ["All", ...Array.from(new Set(reports.map((r) => r.patientLabel)))],
    [reports],
  );
  const [selectedPerson, setSelectedPerson] = useState("All");
  const filter = hideFilter ? "All" : selectedPerson;

  const allSeries = useMemo(() => buildBiomarkerTrends(reports, filter), [reports, filter]);
  const multiPoint = allSeries.filter((s) => s.points.length >= 2);
  const displayed = (multiPoint.length > 0 ? multiPoint : allSeries).slice(0, 6);

  if (reports.length === 0) return null;

  return (
    <section className="ds-card" aria-labelledby="trends-h">
      <div className="ds-card-head">
        <div>
          <h2 id="trends-h">{title}</h2>
          <p>
            {multiPoint.length > 0
              ? `Tracking ${multiPoint.length} recurring biomarker${multiPoint.length === 1 ? "" : "s"} over time · green band = normal range`
              : "Baseline values from your first report - upload a follow-up report later to chart progress over time"}
          </p>
        </div>
        {!hideFilter && people.length > 2 && (
          <select
            className="select"
            aria-label="Filter trends by family member"
            value={selectedPerson}
            onChange={(e) => setSelectedPerson(e.target.value)}
          >
            {people.map((p) => (
              <option key={p} value={p}>
                {p === "All" ? "All family" : p}
              </option>
            ))}
          </select>
        )}
      </div>

      {displayed.length === 0 ? (
        <p style={{ padding: "16px 20px", margin: 0, color: "#6b786f", fontSize: 13.5 }}>
          No numeric biomarkers found to chart yet.
        </p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: 12,
            padding: "16px 18px 18px",
          }}
        >
          {displayed.map((s) => {
            const deltaSign = s.delta !== null && s.delta > 0 ? "+" : "";
            const deltaColor =
              s.direction === "improved"
                ? "#1b6b45"
                : s.direction === "worsened"
                  ? "#b83728"
                  : "#5f6e66";
            return (
              <div
                key={s.key}
                style={{
                  padding: "14px 15px 10px",
                  border: "1px solid #e4eae2",
                  borderRadius: 12,
                  background: "#fbfcfa",
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 650, color: "#1c2a23" }}>{s.label}</div>
                    <div style={{ marginTop: 3, display: "flex", alignItems: "baseline", gap: 5 }}>
                      <strong style={{ fontSize: 20, letterSpacing: "-0.03em", color: "#122019" }}>
                        {s.latest.value}
                      </strong>
                      <span style={{ fontSize: 12, color: "#6b786f" }}>{s.unit}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    {s.latest.flag === "high" || s.latest.flag === "low" ? (
                      <span className={`ds-pill ${s.latest.flag}`}>{s.latest.flag.toUpperCase()}</span>
                    ) : (
                      <span className="ds-pill" style={{ background: "#e5f3ea", color: "#1b5e3a" }}>NORMAL</span>
                    )}
                    {s.delta !== null && (
                      <div style={{ marginTop: 5, fontSize: 11.5, fontWeight: 600, color: deltaColor }}>
                        {deltaSign}{s.delta} {s.direction === "improved" ? "· improving" : s.direction === "worsened" ? "· watch" : ""}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ marginTop: 8 }}>
                  <Sparkline series={s} />
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4, fontSize: 11.5, color: "#76847b" }}>
                  <span>
                    {s.refMin !== null && s.refMax !== null
                      ? `Normal: ${s.refMin} – ${s.refMax}`
                      : s.refMax !== null
                        ? `Normal: < ${s.refMax}`
                        : `${s.points.length} reading${s.points.length === 1 ? "" : "s"}`}
                  </span>
                  <Link href={`/reports/${s.latest.reportId}`} style={{ color: "#285b49", fontWeight: 600 }}>
                    Latest →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
