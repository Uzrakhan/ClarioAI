-- ClarioAI Cross-Device Cloud Vault (Patients + Saved Reports + Chat Threads)
-- Safe to run in Supabase SQL Editor on both new and existing projects.

BEGIN;

-- 1. Ensure public.patients exists with expected columns and owner-only RLS
CREATE TABLE IF NOT EXISTS public.patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 120),
  relationship text NOT NULL DEFAULT 'Family member' CHECK (char_length(btrim(relationship)) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.patients TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'patients' AND policyname = 'clario_patients_select_self'
  ) THEN
    CREATE POLICY clario_patients_select_self ON public.patients
      FOR SELECT TO authenticated
      USING (owner_user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'patients' AND policyname = 'clario_patients_insert_self'
  ) THEN
    CREATE POLICY clario_patients_insert_self ON public.patients
      FOR INSERT TO authenticated
      WITH CHECK (owner_user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'patients' AND policyname = 'clario_patients_update_self'
  ) THEN
    CREATE POLICY clario_patients_update_self ON public.patients
      FOR UPDATE TO authenticated
      USING (owner_user_id = auth.uid())
      WITH CHECK (owner_user_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'patients' AND policyname = 'clario_patients_delete_self'
  ) THEN
    CREATE POLICY clario_patients_delete_self ON public.patients
      FOR DELETE TO authenticated
      USING (owner_user_id = auth.uid());
  END IF;
END;
$$;

-- 2. Analyzed reports saved per user & optional patient profile
CREATE TABLE IF NOT EXISTS public.saved_reports (
  id text PRIMARY KEY,
  owner_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  patient_id uuid NULL REFERENCES public.patients (id) ON DELETE SET NULL,
  patient_label text NOT NULL DEFAULT 'Self',
  file_name text NOT NULL,
  file_kind text NOT NULL DEFAULT 'PDF' CHECK (file_kind IN ('PDF', 'IMG')),
  language text NOT NULL DEFAULT 'hinglish' CHECK (language IN ('hinglish', 'english', 'hindi')),
  report_title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  urgency text NOT NULL DEFAULT 'routine' CHECK (urgency IN ('routine', 'soon', 'urgent')),
  urgency_note text NOT NULL DEFAULT '',
  red_flag boolean NOT NULL DEFAULT false,
  results jsonb NOT NULL DEFAULT '[]'::jsonb,
  doctor_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  whatsapp_summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_reports_owner_created
  ON public.saved_reports (owner_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_reports_patient
  ON public.saved_reports (patient_id, created_at DESC);

ALTER TABLE public.saved_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.saved_reports FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_reports TO authenticated;

DROP POLICY IF EXISTS clario_saved_reports_owner_all ON public.saved_reports;
CREATE POLICY clario_saved_reports_owner_all
  ON public.saved_reports
  FOR ALL TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (
    owner_user_id = auth.uid()
    AND (
      patient_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.patients p
        WHERE p.id = saved_reports.patient_id
          AND p.owner_user_id = auth.uid()
      )
    )
  );

-- 3. Chat threads synced across phone & laptop per user
CREATE TABLE IF NOT EXISTS public.chat_threads (
  id text PRIMARY KEY,
  owner_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title text NOT NULL,
  language text NOT NULL DEFAULT 'hinglish' CHECK (language IN ('auto', 'hinglish', 'english', 'hindi')),
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_threads_owner_updated
  ON public.chat_threads (owner_user_id, updated_at DESC);

ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.chat_threads FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.chat_threads TO authenticated;

DROP POLICY IF EXISTS clario_chat_threads_owner_all ON public.chat_threads;
CREATE POLICY clario_chat_threads_owner_all
  ON public.chat_threads
  FOR ALL TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

COMMIT;
