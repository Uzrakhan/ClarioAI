BEGIN;

-- `public.patients` predates the checked-in migrations. Validate the expected
-- ownership schema rather than silently inventing a second patients table.
DO $migration$
DECLARE
    missing_columns text[];
BEGIN
    IF to_regclass('public.patients') IS NULL THEN
        RAISE EXCEPTION 'Expected public.patients to exist before this migration';
    END IF;

    SELECT array_agg(required.column_name)
    INTO missing_columns
    FROM (VALUES
        ('id', 'uuid'),
        ('owner_user_id', 'uuid'),
        ('display_name', 'text'),
        ('relationship', 'text'),
        ('created_at', 'timestamp with time zone')
    ) AS required(column_name, data_type)
    LEFT JOIN information_schema.columns AS actual
      ON actual.table_schema = 'public'
     AND actual.table_name = 'patients'
     AND actual.column_name = required.column_name
     AND actual.data_type = required.data_type
    WHERE actual.column_name IS NULL;

    IF missing_columns IS NOT NULL THEN
        RAISE EXCEPTION 'public.patients is missing expected column/type pairs: %', missing_columns;
    END IF;
END;
$migration$;

COMMENT ON TABLE public.patients IS
    'Patient profiles owned by a Supabase Auth user. Expected columns: id uuid, owner_user_id uuid, display_name text, relationship text, created_at timestamptz.';

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.patients FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.patients TO authenticated;

DROP POLICY IF EXISTS clario_patients_owner_guard ON public.patients;
DROP POLICY IF EXISTS clario_patients_select_owned ON public.patients;
DROP POLICY IF EXISTS clario_patients_insert_owned ON public.patients;

-- Restrictive owner guard clamps any other permissive policy on this table.
CREATE POLICY clario_patients_owner_guard
    ON public.patients
    AS RESTRICTIVE
    FOR ALL TO authenticated
    USING (owner_user_id = (SELECT clario_private.request_user_id()))
    WITH CHECK (owner_user_id = (SELECT clario_private.request_user_id()));

CREATE POLICY clario_patients_select_owned
    ON public.patients
    FOR SELECT TO authenticated
    USING (owner_user_id = (SELECT clario_private.request_user_id()));

CREATE POLICY clario_patients_insert_owned
    ON public.patients
    FOR INSERT TO authenticated
    WITH CHECK (owner_user_id = (SELECT clario_private.request_user_id()));

-- A dedicated role is used only with short-lived JWTs from a separately
-- registered custom OIDC issuer. It is not a login, admin, or RLS-bypass role.
DO $role$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clario_backend') THEN
        IF EXISTS (
            SELECT 1
            FROM information_schema.role_table_grants
            WHERE grantee = 'clario_backend'
        ) OR EXISTS (
            SELECT 1
            FROM pg_namespace AS namespace
            WHERE has_schema_privilege('clario_backend', namespace.oid, 'CREATE')
        ) THEN
            RAISE EXCEPTION 'Existing clario_backend object grants require manual privilege review';
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clario_backend') THEN
        CREATE ROLE clario_backend
            NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    ELSE
        ALTER ROLE clario_backend
            NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_auth_members AS membership
        JOIN pg_roles AS granted_role ON granted_role.oid = membership.roleid
        JOIN pg_roles AS member_role ON member_role.oid = membership.member
        WHERE member_role.rolname = 'clario_backend'
    ) THEN
        RAISE EXCEPTION 'clario_backend must not be a member of any other role';
    END IF;

    -- Only Supabase's connection authenticator may assume this restricted
    -- role. Reject unexpected members so an old/manual grant cannot silently
    -- make the backend capability available to another database role.
    IF EXISTS (
        SELECT 1
        FROM pg_auth_members AS membership
        JOIN pg_roles AS granted_role ON granted_role.oid = membership.roleid
        JOIN pg_roles AS member_role ON member_role.oid = membership.member
        WHERE granted_role.rolname = 'clario_backend'
          AND member_role.rolname <> 'authenticator'
    ) THEN
        RAISE EXCEPTION 'Only authenticator may be a member of clario_backend';
    END IF;
END;
$role$;

GRANT clario_backend TO authenticator;
GRANT USAGE ON SCHEMA public, storage TO clario_backend;
REVOKE CREATE ON SCHEMA public, storage FROM clario_backend;

CREATE SCHEMA IF NOT EXISTS clario_private;
REVOKE ALL ON SCHEMA clario_private FROM PUBLIC, anon, authenticated, clario_backend;

-- Hosted Supabase may not grant custom Postgres roles USAGE on schema auth.
-- Read only claims already verified and installed by the Data API/Storage
-- request context, so policies do not depend on direct Auth-schema function access.
GRANT USAGE ON SCHEMA clario_private TO PUBLIC;
CREATE OR REPLACE FUNCTION clario_private.request_claim(claim_name text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
    SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.' || claim_name, true), ''),
        NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> claim_name
    );
$function$;
CREATE OR REPLACE FUNCTION clario_private.request_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
    SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.sub', true), ''),
        NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )::uuid;
$function$;
REVOKE ALL ON FUNCTION clario_private.request_claim(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION clario_private.request_user_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION clario_private.request_claim(text) TO PUBLIC;
GRANT EXECUTE ON FUNCTION clario_private.request_user_id() TO PUBLIC;

CREATE TABLE IF NOT EXISTS clario_private.backend_oidc_issuers (
    issuer text PRIMARY KEY,
    enabled boolean NOT NULL DEFAULT true,
    CONSTRAINT clario_backend_issuer_https_check CHECK (issuer LIKE 'https://%')
);
REVOKE ALL ON TABLE clario_private.backend_oidc_issuers FROM PUBLIC, anon, authenticated, clario_backend;

-- Fail closed until an administrator adds the exact issuer registered in
-- Supabase Authentication > Third-Party Auth. This avoids trusting arbitrary
-- third-party issuers that might also be configured in the project later.
CREATE OR REPLACE FUNCTION clario_private.is_trusted_backend_issuer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM clario_private.backend_oidc_issuers AS trusted
        WHERE trusted.enabled
          AND trusted.issuer = (clario_private.request_claim('iss'))
    );
$function$;
REVOKE ALL ON FUNCTION clario_private.is_trusted_backend_issuer() FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA clario_private TO clario_backend;
GRANT EXECUTE ON FUNCTION clario_private.is_trusted_backend_issuer() TO clario_backend;

-- The backend role can inspect only the patient named by the scoped token.
REVOKE ALL ON TABLE public.patients FROM clario_backend;
GRANT SELECT (id, owner_user_id) ON TABLE public.patients TO clario_backend;
DROP POLICY IF EXISTS clario_patients_backend_scope ON public.patients;
DROP POLICY IF EXISTS clario_patients_backend_guard ON public.patients;
CREATE POLICY clario_patients_backend_guard
    ON public.patients
    AS RESTRICTIVE
    FOR SELECT TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND id::text = (clario_private.request_claim('patient_id'))
        AND owner_user_id = (SELECT clario_private.request_user_id())
    );
CREATE POLICY clario_patients_backend_scope
    ON public.patients
    FOR SELECT TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND id::text = (clario_private.request_claim('patient_id'))
        AND owner_user_id = (SELECT clario_private.request_user_id())
    );

-- The migration creating medical_documents is retained for history. This
-- follow-up removes its authenticated write grants and policies.
ALTER TABLE public.medical_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.medical_documents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.medical_documents TO authenticated;

REVOKE ALL ON TABLE public.medical_documents FROM clario_backend;
GRANT SELECT (
    id, patient_id, uploaded_by_user_id, bucket_id, storage_path,
    original_filename, mime_type, file_size_bytes,
    upload_status, processing_status, verification_status, created_at
) ON TABLE public.medical_documents TO clario_backend;
GRANT INSERT (
    id, patient_id, uploaded_by_user_id, bucket_id, storage_path,
    original_filename, mime_type, file_size_bytes,
    upload_status, processing_status, verification_status
) ON TABLE public.medical_documents TO clario_backend;
GRANT UPDATE (upload_status, processing_status, verification_status)
    ON TABLE public.medical_documents TO clario_backend;

DROP POLICY IF EXISTS clario_medical_documents_select_owned_patient ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_insert_owned_patient ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_update_owned_patient ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_user_read_guard ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_user_select_owned ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_read_guard ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_insert_guard ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_update_guard ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_select_scope ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_insert_upload ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_complete_upload ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_fail_upload ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_start_processing ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_finish_processing ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_fail_processing ON public.medical_documents;
DROP POLICY IF EXISTS clario_medical_documents_backend_verify ON public.medical_documents;

CREATE POLICY clario_medical_documents_user_read_guard
    ON public.medical_documents
    AS RESTRICTIVE
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.patients AS patient
            WHERE patient.id = medical_documents.patient_id
              AND patient.owner_user_id = (SELECT clario_private.request_user_id())
        )
    );

CREATE POLICY clario_medical_documents_user_select_owned
    ON public.medical_documents
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.patients AS patient
            WHERE patient.id = medical_documents.patient_id
              AND patient.owner_user_id = (SELECT clario_private.request_user_id())
        )
    );

CREATE POLICY clario_medical_documents_backend_select_scope
    ON public.medical_documents
    FOR SELECT TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND (clario_private.request_claim('action')) IN (
            'upload', 'upload_complete', 'upload_failed', 'cleanup_required', 'process',
            'process_start', 'process_complete', 'process_failed', 'verify', 'cleanup'
        )
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND EXISTS (
            SELECT 1 FROM public.patients AS patient
            WHERE patient.id = medical_documents.patient_id
              AND patient.owner_user_id = (SELECT clario_private.request_user_id())
        )
    );

CREATE POLICY clario_medical_documents_backend_read_guard
    ON public.medical_documents
    AS RESTRICTIVE
    FOR SELECT TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND (clario_private.request_claim('action')) IN (
            'upload', 'upload_complete', 'upload_failed', 'cleanup_required', 'process',
            'process_start', 'process_complete', 'process_failed', 'verify', 'cleanup'
        )
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND EXISTS (
            SELECT 1 FROM public.patients AS patient
            WHERE patient.id = medical_documents.patient_id
              AND patient.owner_user_id = (SELECT clario_private.request_user_id())
        )
    );

CREATE POLICY clario_medical_documents_backend_insert_guard
    ON public.medical_documents
    AS RESTRICTIVE
    FOR INSERT TO clario_backend
    WITH CHECK (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND (clario_private.request_claim('action')) = 'upload'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND upload_status = 'uploading'
        AND processing_status = 'pending'
        AND verification_status = 'pending'
    );

CREATE POLICY clario_medical_documents_backend_update_guard
    ON public.medical_documents
    AS RESTRICTIVE
    FOR UPDATE TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND (clario_private.request_claim('action')) IN (
            'upload_complete', 'upload_failed', 'cleanup_required',
            'process_start', 'process_complete', 'process_failed', 'verify'
        )
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND EXISTS (
            SELECT 1 FROM public.patients AS patient
            WHERE patient.id = medical_documents.patient_id
              AND patient.owner_user_id = (SELECT clario_private.request_user_id())
        )
    )
    WITH CHECK (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND (
            ((clario_private.request_claim('action')) = 'upload_complete' AND upload_status = 'uploaded')
            OR ((clario_private.request_claim('action')) IN ('upload_failed', 'cleanup_required') AND upload_status IN ('failed', 'cleanup_required'))
            OR ((clario_private.request_claim('action')) = 'process_start' AND processing_status = 'processing')
            OR ((clario_private.request_claim('action')) = 'process_complete' AND processing_status = 'completed')
            OR ((clario_private.request_claim('action')) = 'process_failed' AND processing_status = 'failed')
            OR ((clario_private.request_claim('action')) = 'verify' AND verification_status IN ('verified', 'rejected'))
        )
    );

CREATE POLICY clario_medical_documents_backend_insert_upload
    ON public.medical_documents
    FOR INSERT TO clario_backend
    WITH CHECK (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('role')) = 'clario_backend'
        AND (clario_private.request_claim('action')) = 'upload'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND bucket_id = 'medical-documents'
        AND storage_path = uploaded_by_user_id::text || '/' || patient_id::text || '/' || id::text ||
            CASE mime_type WHEN 'application/pdf' THEN '.pdf' WHEN 'image/jpeg' THEN '.jpg' WHEN 'image/png' THEN '.png' END
        AND upload_status = 'uploading'
        AND processing_status = 'pending'
        AND verification_status = 'pending'
        AND EXISTS (
            SELECT 1 FROM public.patients AS patient
            WHERE patient.id = medical_documents.patient_id
              AND patient.owner_user_id = (SELECT clario_private.request_user_id())
        )
    );

CREATE POLICY clario_medical_documents_backend_complete_upload
    ON public.medical_documents
    FOR UPDATE TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'upload_complete'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND upload_status = 'uploading'
    )
    WITH CHECK (upload_status = 'uploaded');

CREATE POLICY clario_medical_documents_backend_fail_upload
    ON public.medical_documents
    FOR UPDATE TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) IN ('upload_failed', 'cleanup_required')
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND upload_status = 'uploading'
    )
    WITH CHECK (upload_status IN ('failed', 'cleanup_required'));

CREATE POLICY clario_medical_documents_backend_start_processing
    ON public.medical_documents
    FOR UPDATE TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'process_start'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND upload_status = 'uploaded'
        AND processing_status = 'pending'
    )
    WITH CHECK (processing_status = 'processing');

CREATE POLICY clario_medical_documents_backend_finish_processing
    ON public.medical_documents
    FOR UPDATE TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'process_complete'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND processing_status = 'processing'
    )
    WITH CHECK (processing_status = 'completed');

CREATE POLICY clario_medical_documents_backend_fail_processing
    ON public.medical_documents
    FOR UPDATE TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'process_failed'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND processing_status = 'processing'
    )
    WITH CHECK (processing_status = 'failed');

CREATE POLICY clario_medical_documents_backend_verify
    ON public.medical_documents
    FOR UPDATE TO clario_backend
    USING (
        clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'verify'
        AND id::text = (clario_private.request_claim('document_id'))
        AND patient_id::text = (clario_private.request_claim('patient_id'))
        AND uploaded_by_user_id = (SELECT clario_private.request_user_id())
        AND upload_status = 'uploaded'
        AND verification_status = 'pending'
    )
    WITH CHECK (verification_status IN ('verified', 'rejected'));

-- Column grants and RLS scope the operation; this trigger additionally ensures
-- each short-lived action token can change only its one intended status field.
CREATE OR REPLACE FUNCTION clario_private.enforce_medical_document_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
DECLARE
    token_action text := clario_private.request_claim('action');
BEGIN
    IF current_user IS DISTINCT FROM 'clario_backend'
       OR (clario_private.request_claim('role')) IS DISTINCT FROM 'clario_backend'
       OR clario_private.is_trusted_backend_issuer() IS NOT TRUE
       OR NEW.id::text IS DISTINCT FROM (clario_private.request_claim('document_id'))
       OR NEW.patient_id::text IS DISTINCT FROM (clario_private.request_claim('patient_id'))
       OR NEW.uploaded_by_user_id::text IS DISTINCT FROM (clario_private.request_claim('sub'))
    THEN
        RAISE EXCEPTION 'Document status transition denied' USING ERRCODE = '42501';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.patient_id IS DISTINCT FROM OLD.patient_id
       OR NEW.uploaded_by_user_id IS DISTINCT FROM OLD.uploaded_by_user_id
       OR NEW.bucket_id IS DISTINCT FROM OLD.bucket_id
       OR NEW.storage_path IS DISTINCT FROM OLD.storage_path
       OR NEW.original_filename IS DISTINCT FROM OLD.original_filename
       OR NEW.mime_type IS DISTINCT FROM OLD.mime_type
       OR NEW.file_size_bytes IS DISTINCT FROM OLD.file_size_bytes
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
        RAISE EXCEPTION 'Document identity fields are immutable' USING ERRCODE = '42501';
    END IF;

    IF token_action = 'upload_complete'
       AND OLD.upload_status = 'uploading'
       AND NEW.upload_status = 'uploaded'
       AND NEW.processing_status IS NOT DISTINCT FROM OLD.processing_status
       AND NEW.verification_status IS NOT DISTINCT FROM OLD.verification_status
    THEN
        RETURN NEW;
    ELSIF token_action = 'upload_failed'
       AND OLD.upload_status = 'uploading'
       AND NEW.upload_status = 'failed'
       AND NEW.processing_status IS NOT DISTINCT FROM OLD.processing_status
       AND NEW.verification_status IS NOT DISTINCT FROM OLD.verification_status
    THEN
        RETURN NEW;
    ELSIF token_action = 'cleanup_required'
       AND OLD.upload_status = 'uploading'
       AND NEW.upload_status = 'cleanup_required'
       AND NEW.processing_status IS NOT DISTINCT FROM OLD.processing_status
       AND NEW.verification_status IS NOT DISTINCT FROM OLD.verification_status
    THEN
        RETURN NEW;
    ELSIF token_action = 'process_start'
       AND OLD.upload_status = 'uploaded'
       AND OLD.processing_status = 'pending'
       AND NEW.upload_status IS NOT DISTINCT FROM OLD.upload_status
       AND NEW.processing_status = 'processing'
       AND NEW.verification_status IS NOT DISTINCT FROM OLD.verification_status
    THEN
        RETURN NEW;
    ELSIF token_action = 'process_complete'
       AND OLD.processing_status = 'processing'
       AND NEW.upload_status IS NOT DISTINCT FROM OLD.upload_status
       AND NEW.processing_status = 'completed'
       AND NEW.verification_status IS NOT DISTINCT FROM OLD.verification_status
    THEN
        RETURN NEW;
    ELSIF token_action = 'process_failed'
       AND OLD.processing_status = 'processing'
       AND NEW.upload_status IS NOT DISTINCT FROM OLD.upload_status
       AND NEW.processing_status = 'failed'
       AND NEW.verification_status IS NOT DISTINCT FROM OLD.verification_status
    THEN
        RETURN NEW;
    ELSIF token_action = 'verify'
       AND OLD.upload_status = 'uploaded'
       AND OLD.verification_status = 'pending'
       AND NEW.upload_status IS NOT DISTINCT FROM OLD.upload_status
       AND NEW.processing_status IS NOT DISTINCT FROM OLD.processing_status
       AND NEW.verification_status IN ('verified', 'rejected')
    THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Document status transition denied' USING ERRCODE = '42501';
END;
$function$;
REVOKE ALL ON FUNCTION clario_private.enforce_medical_document_transition() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION clario_private.enforce_medical_document_transition() TO clario_backend;

DROP TRIGGER IF EXISTS clario_medical_document_status_transition ON public.medical_documents;
CREATE TRIGGER clario_medical_document_status_transition
    BEFORE UPDATE ON public.medical_documents
    FOR EACH ROW
    EXECUTE FUNCTION clario_private.enforce_medical_document_transition();

-- Keep this bucket private and enforce the upload limits at Storage as well as
-- in FastAPI. This is migration code only; it is not executed by this change.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'medical-documents',
    'medical-documents',
    false,
    10485760,
    ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[]
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[];

GRANT USAGE ON SCHEMA storage TO clario_backend;
REVOKE ALL ON TABLE storage.objects FROM clario_backend;
GRANT SELECT, INSERT, DELETE ON TABLE storage.objects TO clario_backend;
GRANT EXECUTE ON FUNCTION storage.foldername(text) TO clario_backend;

DROP POLICY IF EXISTS clario_medical_documents_storage_select_guard ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_insert_guard ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_update_guard ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_delete_guard ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_select_owned ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_insert_pending ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_delete_cleanup ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_user_verified_read ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_backend_process_read ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_backend_upload ON storage.objects;
DROP POLICY IF EXISTS clario_medical_documents_storage_backend_cleanup ON storage.objects;

CREATE POLICY clario_medical_documents_storage_select_guard
    ON storage.objects
    AS RESTRICTIVE
    FOR SELECT TO public
    USING (
        bucket_id <> 'medical-documents'
        OR EXISTS (
            SELECT 1
            FROM public.medical_documents AS document
            JOIN public.patients AS patient ON patient.id = document.patient_id
            WHERE document.bucket_id = 'medical-documents'
              AND document.storage_path = storage.objects.name
              AND document.patient_id::text = (storage.foldername(storage.objects.name))[2]
              AND document.uploaded_by_user_id = (SELECT clario_private.request_user_id())
              AND patient.owner_user_id = (SELECT clario_private.request_user_id())
              AND (
                  ((clario_private.request_claim('role')) = 'authenticated'
                   AND document.upload_status = 'uploaded'
                   AND document.verification_status = 'verified')
                  OR
                  ((clario_private.request_claim('role')) = 'clario_backend'
                   AND clario_private.is_trusted_backend_issuer()
                   AND (clario_private.request_claim('action')) = 'process'
                   AND document.id::text = (clario_private.request_claim('document_id'))
                   AND document.patient_id::text = (clario_private.request_claim('patient_id'))
                   AND document.upload_status = 'uploaded')
              )
        )
    );

CREATE POLICY clario_medical_documents_storage_user_verified_read
    ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'medical-documents'
        AND EXISTS (
            SELECT 1 FROM public.medical_documents AS document
            WHERE document.bucket_id = storage.objects.bucket_id
              AND document.storage_path = storage.objects.name
              AND document.uploaded_by_user_id = (SELECT clario_private.request_user_id())
              AND document.upload_status = 'uploaded'
              AND document.verification_status = 'verified'
        )
    );

CREATE POLICY clario_medical_documents_storage_backend_process_read
    ON storage.objects
    FOR SELECT TO clario_backend
    USING (
        bucket_id = 'medical-documents'
        AND clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'process'
        AND name LIKE (SELECT clario_private.request_user_id())::text || '/' || (clario_private.request_claim('patient_id')) || '/' || (clario_private.request_claim('document_id')) || '.%'
        AND EXISTS (
            SELECT 1 FROM public.medical_documents AS document
            WHERE document.bucket_id = storage.objects.bucket_id
              AND document.storage_path = storage.objects.name
              AND document.id::text = (clario_private.request_claim('document_id'))
              AND document.patient_id::text = (clario_private.request_claim('patient_id'))
              AND document.uploaded_by_user_id = (SELECT clario_private.request_user_id())
              AND document.upload_status = 'uploaded'
        )
    );

CREATE POLICY clario_medical_documents_storage_insert_guard
    ON storage.objects
    AS RESTRICTIVE
    FOR INSERT TO public
    WITH CHECK (
        bucket_id <> 'medical-documents'
        OR (
            (clario_private.request_claim('role')) = 'clario_backend'
            AND clario_private.is_trusted_backend_issuer()
            AND (clario_private.request_claim('action')) = 'upload'
            AND array_length(storage.foldername(name), 1) = 2
            AND (storage.foldername(name))[1] = (SELECT clario_private.request_user_id())::text
            AND (storage.foldername(name))[2] = (clario_private.request_claim('patient_id'))
            AND name = (SELECT clario_private.request_user_id())::text || '/' || (clario_private.request_claim('patient_id')) || '/' || (clario_private.request_claim('document_id')) ||
                CASE lower(split_part(name, '.', array_length(string_to_array(name, '.'), 1)))
                    WHEN 'pdf' THEN '.pdf' WHEN 'jpg' THEN '.jpg' WHEN 'png' THEN '.png' ELSE '' END
            AND EXISTS (
                SELECT 1 FROM public.medical_documents AS document
                JOIN public.patients AS patient ON patient.id = document.patient_id
                WHERE document.bucket_id = 'medical-documents'
                  AND document.storage_path = storage.objects.name
                  AND document.id::text = (clario_private.request_claim('document_id'))
                  AND document.patient_id::text = (clario_private.request_claim('patient_id'))
                  AND document.uploaded_by_user_id = (SELECT clario_private.request_user_id())
                  AND document.upload_status = 'uploading'
                  AND patient.owner_user_id = (SELECT clario_private.request_user_id())
            )
        )
    );

CREATE POLICY clario_medical_documents_storage_backend_upload
    ON storage.objects
    FOR INSERT TO clario_backend
    WITH CHECK (
        bucket_id = 'medical-documents'
        AND clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'upload'
        AND array_length(storage.foldername(name), 1) = 2
        AND (storage.foldername(name))[1] = (SELECT clario_private.request_user_id())::text
        AND (storage.foldername(name))[2] = (clario_private.request_claim('patient_id'))
        AND EXISTS (
            SELECT 1 FROM public.medical_documents AS document
            WHERE document.bucket_id = 'medical-documents'
              AND document.storage_path = storage.objects.name
              AND document.id::text = (clario_private.request_claim('document_id'))
              AND document.patient_id::text = (clario_private.request_claim('patient_id'))
              AND document.uploaded_by_user_id = (SELECT clario_private.request_user_id())
              AND document.upload_status = 'uploading'
        )
    );

-- No role may update objects in the medical-documents bucket. Upsert is denied.
CREATE POLICY clario_medical_documents_storage_update_guard
    ON storage.objects
    AS RESTRICTIVE
    FOR UPDATE TO public
    USING (bucket_id <> 'medical-documents')
    WITH CHECK (bucket_id <> 'medical-documents');

CREATE POLICY clario_medical_documents_storage_delete_guard
    ON storage.objects
    AS RESTRICTIVE
    FOR DELETE TO public
    USING (
        bucket_id <> 'medical-documents'
        OR (
            (clario_private.request_claim('role')) = 'clario_backend'
            AND clario_private.is_trusted_backend_issuer()
            AND (clario_private.request_claim('action')) = 'cleanup'
            AND array_length(storage.foldername(name), 1) = 2
            AND (storage.foldername(name))[1] = (SELECT clario_private.request_user_id())::text
            AND (storage.foldername(name))[2] = (clario_private.request_claim('patient_id'))
            AND EXISTS (
                SELECT 1 FROM public.medical_documents AS document
                WHERE document.bucket_id = 'medical-documents'
                  AND document.storage_path = storage.objects.name
                  AND document.id::text = (clario_private.request_claim('document_id'))
                  AND document.patient_id::text = (clario_private.request_claim('patient_id'))
                  AND document.uploaded_by_user_id = (SELECT clario_private.request_user_id())
                  AND document.upload_status IN ('uploading', 'failed', 'cleanup_required')
            )
        )
    );

CREATE POLICY clario_medical_documents_storage_backend_cleanup
    ON storage.objects
    FOR DELETE TO clario_backend
    USING (
        bucket_id = 'medical-documents'
        AND clario_private.is_trusted_backend_issuer()
        AND (clario_private.request_claim('action')) = 'cleanup'
        AND array_length(storage.foldername(name), 1) = 2
        AND (storage.foldername(name))[1] = (SELECT clario_private.request_user_id())::text
        AND (storage.foldername(name))[2] = (clario_private.request_claim('patient_id'))
        AND EXISTS (
            SELECT 1 FROM public.medical_documents AS document
            WHERE document.bucket_id = 'medical-documents'
              AND document.storage_path = storage.objects.name
              AND document.id::text = (clario_private.request_claim('document_id'))
              AND document.patient_id::text = (clario_private.request_claim('patient_id'))
              AND document.uploaded_by_user_id = (SELECT clario_private.request_user_id())
              AND document.upload_status IN ('uploading', 'failed', 'cleanup_required')
        )
    );

COMMIT;
