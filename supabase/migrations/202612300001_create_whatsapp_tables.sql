-- Persistent state & deduplication for the ClarioAI WhatsApp Cloud API bot.
-- Access is restricted to the server-side service role (no client/browser access).

CREATE TABLE IF NOT EXISTS public.whatsapp_sessions (
  wa_id TEXT PRIMARY KEY,
  language TEXT NOT NULL DEFAULT 'hinglish' CHECK (language IN ('hinglish', 'hindi', 'english')),
  welcomed BOOLEAN NOT NULL DEFAULT false,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  report_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.whatsapp_processed_messages (
  message_id TEXT PRIMARY KEY,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_processed_at
  ON public.whatsapp_processed_messages (processed_at);

ALTER TABLE public.whatsapp_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_processed_messages ENABLE ROW LEVEL SECURITY;

-- Deny all direct anon/authenticated PostgREST access (backend webhook uses service role)
REVOKE ALL ON TABLE public.whatsapp_sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.whatsapp_processed_messages FROM anon, authenticated;
