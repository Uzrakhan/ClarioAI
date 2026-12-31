export type ReportLanguage = "hinglish" | "english" | "hindi";

export type AnalyzedResultItem = {
  testName: string;
  value: string;
  unit: string;
  referenceRange: string;
  flag: "low" | "normal" | "high" | "unknown";
  explanation: string;
};

export type AnalyzedReport = {
  id: string;
  createdAt: string;
  fileName: string;
  fileKind: "PDF" | "IMG";
  language: ReportLanguage;
  patientId?: string | null;
  patientLabel: string;
  reportTitle: string;
  summary: string;
  urgency: "routine" | "soon" | "urgent";
  urgencyNote: string;
  redFlag: boolean;
  results: AnalyzedResultItem[];
  doctorQuestions: string[];
  whatsappSummary: string;
};

const STORAGE_KEY = "clarioai_saved_reports_v1";
const MAX_STORED = 30;

export function listSavedReports(): AnalyzedReport[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnalyzedReport[]) : [];
  } catch {
    return [];
  }
}

export function saveAnalyzedReport(report: AnalyzedReport): AnalyzedReport[] {
  const existing = listSavedReports().filter((r) => r.id !== report.id);
  const next = [report, ...existing].slice(0, MAX_STORED);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage quota full; keep working in memory
    }
  }
  return next;
}

export function getSavedReportById(id: string): AnalyzedReport | null {
  return listSavedReports().find((r) => r.id === id) ?? null;
}

export function deleteSavedReport(id: string): AnalyzedReport[] {
  const next = listSavedReports().filter((r) => r.id !== id);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function buildWhatsAppShareUrl(summaryText: string): string {
  const clean = summaryText
    .replace(/\*\*([^*]+)\*\*/g, "*$1*")
    .trim()
    .slice(0, 1500);
  const message = `${clean}\n\n,  Explained simply by ClarioAI (https://clarioai-jade.vercel.app)\n_Note: For understanding only, always confirm with a doctor._`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export const SAMPLE_REPORT_TEXT = `COMPLETE BLOOD COUNT + METABOLIC & VITAMIN PANEL
Sample Date: 12 Nov 2026

Haemoglobin: 10.8 g/dL (Reference Range: 12.0 - 15.5 g/dL)
Total WBC Count: 7,200 /uL (Reference Range: 4,000 - 11,000 /uL)
Platelet Count: 2.4 lakh/uL (Reference Range: 1.5 - 4.1 lakh/uL)
Fasting Blood Glucose: 118 mg/dL (Reference Range: 70 - 100 mg/dL)
HbA1c: 6.1 % (Reference Range: below 5.7 %)
LDL Cholesterol: 142 mg/dL (Reference Range: below 100 mg/dL)
HDL Cholesterol: 48 mg/dL (Reference Range: above 40 mg/dL)
Triglycerides: 135 mg/dL (Reference Range: below 150 mg/dL)
Vitamin D (25-OH): 14 ng/mL (Reference Range: 30 - 100 ng/mL)
TSH (Thyroid Stimulating Hormone): 2.6 uIU/mL (Reference Range: 0.4 - 4.5 uIU/mL)`;

export const SAMPLE_PRESCRIPTION_TEXT = `PRINTED CLINIC PRESCRIPTION (SAMPLE)
1. Cap. Pan-D (Pantoprazole 40mg + Domperidone 30mg) - 1 capsule before breakfast
2. Tab. Azithral 500 (Azithromycin 500mg) - 1 tablet once daily for 3 days
3. Tab. Dolo 650 (Paracetamol 650mg) - SOS for fever/body ache
4. Tab. Shelcal 500 (Calcium 500mg + Vitamin D3 250 IU) - 1 tablet after lunch`;
