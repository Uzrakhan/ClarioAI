import type { AnalyzedReport } from "./report-store.ts";

export type StoredChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  displayText?: string;
  files?: Array<{ id: string; name: string; mime: string; data: string; preview?: string; bytes: number }>;
};

export type StoredChatThread = {
  id: string;
  title: string;
  updatedAt: number;
  messages: StoredChatMessage[];
};

export const MAX_VAULT_THREADS = 25;
export const MAX_VAULT_REPORTS = 40;

export function mergeReportsById(cloud: AnalyzedReport[], local: AnalyzedReport[]): AnalyzedReport[] {
  const byId = new Map<string, AnalyzedReport>();
  for (const r of local) byId.set(r.id, r);
  for (const r of cloud) byId.set(r.id, r);
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, MAX_VAULT_REPORTS);
}

export function mergeThreadsById(cloud: StoredChatThread[], local: StoredChatThread[]): StoredChatThread[] {
  const byId = new Map<string, StoredChatThread>();
  for (const t of local) byId.set(t.id, t);
  for (const t of cloud) {
    const existing = byId.get(t.id);
    if (!existing || t.updatedAt >= existing.updatedAt) byId.set(t.id, t);
  }
  return Array.from(byId.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_VAULT_THREADS);
}
