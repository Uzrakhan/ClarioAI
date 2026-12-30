import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ClarioLang } from "@/lib/groq-ai";

export type StoredTurn = {
  role: "user" | "assistant";
  content: string;
};

export type WhatsAppSession = {
  wa_id: string;
  language: Exclude<ClarioLang, "auto">;
  welcomed: boolean;
  history: StoredTurn[];
  report_count: number;
};

const MAX_HISTORY_TURNS = 8; // 4 user + 4 assistant messages
const RATE_LIMIT_MAX = 15;
const RATE_LIMIT_WINDOW_MS = 10 * 60_000;

// In-memory fallback (works immediately in dev & before SQL migration is applied)
const memSessions = new Map<string, WhatsAppSession>();
const memProcessed = new Map<string, number>();
const memRateHits = new Map<string, number[]>();

let cachedAdminClient: SupabaseClient | null | undefined;

function getSupabaseAdmin(): SupabaseClient | null {
  if (cachedAdminClient !== undefined) return cachedAdminClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    cachedAdminClient = null;
    return null;
  }
  cachedAdminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedAdminClient;
}

function defaultSession(waId: string): WhatsAppSession {
  return {
    wa_id: waId,
    language: "hinglish",
    welcomed: false,
    history: [],
    report_count: 0,
  };
}

/**
 * Returns true if this WhatsApp message ID was already processed (prevents duplicate replies on Meta retries).
 */
export async function claimMessageId(messageId: string): Promise<boolean> {
  const now = Date.now();
  // Prune old in-memory entries periodically
  if (memProcessed.size > 2000) {
    for (const [k, ts] of memProcessed.entries()) {
      if (now - ts > 60 * 60_000) memProcessed.delete(k);
    }
  }
  if (memProcessed.has(messageId)) return false;
  memProcessed.set(messageId, now);

  const admin = getSupabaseAdmin();
  if (!admin) return true;

  try {
    const { error } = await admin
      .from("whatsapp_processed_messages")
      .insert({ message_id: messageId });
    if (error) {
      // Unique constraint violation (23505) means another instance already processed this message
      if (error.code === "23505") return false;
      // If table hasn't been migrated yet, fall back gracefully to in-memory dedup
      return true;
    }
    return true;
  } catch {
    return true;
  }
}

export function isRateLimited(waId: string): boolean {
  const now = Date.now();
  const recent = (memRateHits.get(waId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) return true;
  recent.push(now);
  memRateHits.set(waId, recent);
  return false;
}

export async function getSession(waId: string): Promise<WhatsAppSession> {
  const admin = getSupabaseAdmin();
  if (admin) {
    try {
      const { data, error } = await admin
        .from("whatsapp_sessions")
        .select("wa_id, language, welcomed, history, report_count")
        .eq("wa_id", waId)
        .maybeSingle();

      if (!error && data) {
        const session: WhatsAppSession = {
          wa_id: data.wa_id,
          language:
            data.language === "hindi" || data.language === "english" ? data.language : "hinglish",
          welcomed: Boolean(data.welcomed),
          history: Array.isArray(data.history) ? (data.history as StoredTurn[]).slice(-MAX_HISTORY_TURNS) : [],
          report_count: typeof data.report_count === "number" ? data.report_count : 0,
        };
        memSessions.set(waId, session);
        return session;
      }
    } catch {
      // Fall back to in-memory store if migration isn't applied yet
    }
  }

  return memSessions.get(waId) ?? defaultSession(waId);
}

export async function saveSession(session: WhatsAppSession): Promise<void> {
  const trimmed: WhatsAppSession = {
    ...session,
    history: session.history.slice(-MAX_HISTORY_TURNS),
  };
  memSessions.set(trimmed.wa_id, trimmed);

  const admin = getSupabaseAdmin();
  if (!admin) return;

  try {
    await admin.from("whatsapp_sessions").upsert(
      {
        wa_id: trimmed.wa_id,
        language: trimmed.language,
        welcomed: trimmed.welcomed,
        history: trimmed.history,
        report_count: trimmed.report_count,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "wa_id" },
    );
  } catch {
    // Non-fatal fallback to in-memory store
  }
}
