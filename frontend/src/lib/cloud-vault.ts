import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  deleteSavedReport as deleteLocalReport,
  getSavedReportById as getLocalReportById,
  listSavedReports as listLocalReports,
  saveAnalyzedReport as saveLocalReport,
  type AnalyzedReport,
  type AnalyzedResultItem,
  type ReportLanguage,
} from "@/lib/report-store";
import {
  MAX_VAULT_REPORTS,
  MAX_VAULT_THREADS,
  mergeReportsById,
  mergeThreadsById,
  type StoredChatMessage,
  type StoredChatThread,
} from "@/lib/vault-merge";

export { mergeReportsById, mergeThreadsById, type StoredChatMessage, type StoredChatThread };

export type CloudPatient = {
  id: string;
  display_name: string;
  relationship: string;
  created_at: string;
};

const THREADS_KEY = "clarioai_chat_threads_v2";
const REPORTS_KEY = "clarioai_saved_reports_v1";
const MAX_THREADS = MAX_VAULT_THREADS;
const MAX_REPORTS = MAX_VAULT_REPORTS;

async function getSignedInUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data, error } = await createClient().auth.getUser();
    if (error || !data.user) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

function compactThreadForStorage(t: StoredChatThread): StoredChatThread {
  return {
    id: t.id,
    title: t.title,
    updatedAt: t.updatedAt,
    messages: t.messages.slice(-24).map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      displayText: m.displayText,
      files: m.files?.map(({ id, name, mime, bytes }) => ({ id, name, mime, bytes, data: "" })),
    })),
  };
}

function writeLocalReports(reports: AnalyzedReport[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REPORTS_KEY, JSON.stringify(reports.slice(0, MAX_REPORTS)));
  } catch { /* ignore quota */ }
}

export function readLocalThreads(): StoredChatThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(THREADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredChatThread[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalThreads(threads: StoredChatThread[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      THREADS_KEY,
      JSON.stringify(threads.slice(0, MAX_THREADS).map(compactThreadForStorage)),
    );
  } catch { /* ignore quota */ }
}

/* ---------- Patients (Supabase direct, zero localhost:8000 dependency) ---------- */
export async function fetchPatients(): Promise<CloudPatient[]> {
  const userId = await getSignedInUserId();
  if (!userId) return [];

  const { data, error } = await createClient()
    .from("patients")
    .select("id, display_name, relationship, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message || "Could not load patient profiles.");
  }
  return (data ?? []) as CloudPatient[];
}

export async function createPatientProfile(displayName: string, relationship: string): Promise<CloudPatient> {
  const userId = await getSignedInUserId();
  if (!userId) throw new Error("Please sign in to save family profiles.");

  const { data, error } = await createClient()
    .from("patients")
    .insert({
      owner_user_id: userId,
      display_name: displayName.trim(),
      relationship: relationship.trim() || "Family member",
    })
    .select("id, display_name, relationship, created_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not save patient profile.");
  }
  return data as CloudPatient;
}

export async function fetchPatientById(id: string): Promise<CloudPatient | null> {
  const userId = await getSignedInUserId();
  if (!userId) return null;

  const { data, error } = await createClient()
    .from("patients")
    .select("id, display_name, relationship, created_at")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message || "Could not load patient.");
  return (data as CloudPatient | null) ?? null;
}

export async function deletePatientProfile(id: string): Promise<void> {
  const userId = await getSignedInUserId();
  if (!userId) throw new Error("Please sign in first.");

  const { error } = await createClient().from("patients").delete().eq("id", id);
  if (error) throw new Error(error.message || "Could not delete patient profile.");
}

/* ---------- Saved Reports (Hybrid Local + Supabase Cloud Sync) ---------- */
type ReportRow = {
  id: string;
  created_at: string;
  file_name: string;
  file_kind: string;
  language: string;
  patient_id: string | null;
  patient_label: string;
  report_title: string;
  summary: string;
  urgency: string;
  urgency_note: string;
  red_flag: boolean;
  results: unknown;
  doctor_questions: unknown;
  whatsapp_summary: string;
};

function rowToReport(row: ReportRow): AnalyzedReport {
  return {
    id: row.id,
    createdAt: row.created_at,
    fileName: row.file_name,
    fileKind: row.file_kind === "IMG" ? "IMG" : "PDF",
    language:
      row.language === "english" || row.language === "hindi" ? (row.language as ReportLanguage) : "hinglish",
    patientId: row.patient_id,
    patientLabel: row.patient_label || "Self",
    reportTitle: row.report_title,
    summary: row.summary,
    urgency: row.urgency === "urgent" || row.urgency === "soon" ? row.urgency : "routine",
    urgencyNote: row.urgency_note,
    redFlag: Boolean(row.red_flag),
    results: Array.isArray(row.results) ? (row.results as AnalyzedResultItem[]) : [],
    doctorQuestions: Array.isArray(row.doctor_questions) ? (row.doctor_questions as string[]) : [],
    whatsappSummary: row.whatsapp_summary || "",
  };
}

function reportToRow(report: AnalyzedReport, ownerUserId: string) {
  return {
    id: report.id,
    owner_user_id: ownerUserId,
    patient_id: report.patientId || null,
    patient_label: report.patientLabel || "Self",
    file_name: report.fileName,
    file_kind: report.fileKind,
    language: report.language,
    report_title: report.reportTitle,
    summary: report.summary,
    urgency: report.urgency,
    urgency_note: report.urgencyNote,
    red_flag: report.redFlag,
    results: report.results,
    doctor_questions: report.doctorQuestions,
    whatsapp_summary: report.whatsappSummary,
    created_at: report.createdAt,
  };
}

export async function syncAndListReports(): Promise<{
  reports: AnalyzedReport[];
  syncedToCloud: boolean;
}> {
  const local = listLocalReports();
  const userId = await getSignedInUserId();
  if (!userId) return { reports: local, syncedToCloud: false };

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("saved_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(MAX_REPORTS);

    if (error) return { reports: local, syncedToCloud: false };

    const cloud = ((data ?? []) as ReportRow[]).map(rowToReport);
    const cloudIds = new Set(cloud.map((r) => r.id));

    // Automatically push any local-only guest reports up to the user's cloud vault
    const localOnly = local.filter((r) => !cloudIds.has(r.id));
    if (localOnly.length > 0) {
      await supabase
        .from("saved_reports")
        .upsert(localOnly.map((r) => reportToRow(r, userId)), { onConflict: "id" });
    }

    const merged = mergeReportsById(cloud, local);
    writeLocalReports(merged);
    return { reports: merged, syncedToCloud: true };
  } catch {
    return { reports: local, syncedToCloud: false };
  }
}

export async function persistReport(report: AnalyzedReport): Promise<{ syncedToCloud: boolean }> {
  saveLocalReport(report);
  const userId = await getSignedInUserId();
  if (!userId) return { syncedToCloud: false };

  try {
    const { error } = await createClient()
      .from("saved_reports")
      .upsert(reportToRow(report, userId), { onConflict: "id" });
    return { syncedToCloud: !error };
  } catch {
    return { syncedToCloud: false };
  }
}

export async function fetchReportById(id: string): Promise<AnalyzedReport | null> {
  const local = getLocalReportById(id);
  const userId = await getSignedInUserId();
  if (!userId) return local;

  try {
    const { data, error } = await createClient()
      .from("saved_reports")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      const cloudReport = rowToReport(data as ReportRow);
      saveLocalReport(cloudReport);
      return cloudReport;
    }
  } catch {
    // fallback to local
  }
  return local;
}

export async function removeReport(id: string): Promise<AnalyzedReport[]> {
  const next = deleteLocalReport(id);
  const userId = await getSignedInUserId();
  if (userId) {
    try {
      await createClient().from("saved_reports").delete().eq("id", id);
    } catch { /* ignore */ }
  }
  return next;
}

export async function fetchReportsForPatient(patient: CloudPatient): Promise<AnalyzedReport[]> {
  const { reports } = await syncAndListReports();
  const nameLower = patient.display_name.trim().toLowerCase();
  const relLower = patient.relationship.trim().toLowerCase();
  return reports.filter((r) => {
    if (r.patientId && r.patientId === patient.id) return true;
    const label = r.patientLabel.trim().toLowerCase();
    return label === nameLower || (relLower === "self" && label === "self");
  });
}

/* ---------- Chat Threads (Hybrid Local + Supabase Cloud Sync) ---------- */
type ThreadRow = {
  id: string;
  title: string;
  messages: unknown;
  updated_at: string;
};

export async function syncChatThreads(): Promise<{
  threads: StoredChatThread[];
  syncedToCloud: boolean;
}> {
  const local = readLocalThreads();
  const userId = await getSignedInUserId();
  if (!userId) return { threads: local, syncedToCloud: false };

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("chat_threads")
      .select("id, title, messages, updated_at")
      .order("updated_at", { ascending: false })
      .limit(MAX_THREADS);

    if (error) return { threads: local, syncedToCloud: false };

    const cloud: StoredChatThread[] = ((data ?? []) as ThreadRow[]).map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: new Date(row.updated_at).getTime(),
      messages: Array.isArray(row.messages) ? (row.messages as StoredChatMessage[]) : [],
    }));

    const cloudIds = new Set(cloud.map((t) => t.id));
    const localOnly = local.filter((t) => !cloudIds.has(t.id) && t.messages.length > 0);
    if (localOnly.length > 0) {
      await supabase.from("chat_threads").upsert(
        localOnly.map((t) => {
          const compact = compactThreadForStorage(t);
          return {
            id: compact.id,
            owner_user_id: userId,
            title: compact.title,
            messages: compact.messages,
            updated_at: new Date(compact.updatedAt).toISOString(),
          };
        }),
        { onConflict: "id" },
      );
    }

    const merged = mergeThreadsById(cloud, local);
    writeLocalThreads(merged);
    return { threads: merged, syncedToCloud: true };
  } catch {
    return { threads: local, syncedToCloud: false };
  }
}

export async function upsertChatThread(thread: StoredChatThread, language: string): Promise<void> {
  const compact = compactThreadForStorage(thread);
  const userId = await getSignedInUserId();
  if (!userId) return;

  try {
    await createClient()
      .from("chat_threads")
      .upsert(
        {
          id: compact.id,
          owner_user_id: userId,
          title: compact.title,
          language,
          messages: compact.messages,
          updated_at: new Date(compact.updatedAt).toISOString(),
        },
        { onConflict: "id" },
      );
  } catch { /* non-fatal fallback */ }
}

export async function removeChatThread(id: string): Promise<void> {
  const userId = await getSignedInUserId();
  if (!userId) return;

  try {
    await createClient().from("chat_threads").delete().eq("id", id);
  } catch { /* non-fatal */ }
}

export async function deleteAllUserData(): Promise<{ cloudCleared: boolean }> {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(REPORTS_KEY);
      window.localStorage.removeItem(THREADS_KEY);
      window.localStorage.removeItem("clarioai_chat_messages_v1");
    } catch { /* ignore */ }
  }

  const userId = await getSignedInUserId();
  if (!userId) return { cloudCleared: false };

  try {
    const supabase = createClient();
    await Promise.all([
      supabase.from("saved_reports").delete().eq("owner_user_id", userId),
      supabase.from("chat_threads").delete().eq("owner_user_id", userId),
      supabase.from("patients").delete().eq("owner_user_id", userId),
    ]);
    return { cloudCleared: true };
  } catch {
    return { cloudCleared: false };
  }
}
