"""Static SQL contract checks; these do not replace Supabase RLS integration tests."""

from pathlib import Path
import re
import unittest


MIGRATION = (
    Path(__file__).resolve().parents[2]
    / "supabase"
    / "migrations"
    / "202611130001_secure_patient_and_document_access.sql"
).read_text(encoding="utf-8")


class DocumentSecurityMigrationContractTests(unittest.TestCase):
    def test_authenticated_role_has_no_document_write_grants(self):
        self.assertRegex(
            MIGRATION,
            r"REVOKE ALL ON TABLE public\.medical_documents FROM PUBLIC, anon, authenticated",
        )
        self.assertNotRegex(
            MIGRATION,
            r"GRANT\s+(?:INSERT|UPDATE|ALL).*?TO authenticated",
        )
        self.assertIn("GRANT UPDATE (upload_status, processing_status, verification_status)", MIGRATION)
        self.assertIn("ON TABLE public.medical_documents TO clario_backend", MIGRATION)

    def test_client_cannot_insert_storage_object_and_objects_cannot_be_updated(self):
        insert_guard = policy_body("clario_medical_documents_storage_insert_guard")
        self.assertIn("AS RESTRICTIVE", insert_guard)
        self.assertIn("(clario_private.request_claim('role')) = 'clario_backend'", insert_guard)
        self.assertIn("(clario_private.request_claim('action')) = 'upload'", insert_guard)
        self.assertIn("clario_private.is_trusted_backend_issuer()", insert_guard)

        update_guard = policy_body("clario_medical_documents_storage_update_guard")
        self.assertIn("bucket_id <> 'medical-documents'", update_guard)

    def test_download_requires_uploaded_and_verified_status(self):
        select_guard = policy_body("clario_medical_documents_storage_select_guard")
        self.assertIn("document.upload_status = 'uploaded'", select_guard)
        self.assertIn("document.verification_status = 'verified'", select_guard)

    def test_backend_role_is_not_elevated_and_is_scoped_by_oidc_issuer(self):
        self.assertIn("NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS", MIGRATION)
        self.assertIn("GRANT clario_backend TO authenticator", MIGRATION)
        self.assertIn("Only authenticator may be a member of clario_backend", MIGRATION)
        self.assertIn("CREATE OR REPLACE FUNCTION clario_private.request_claim", MIGRATION)
        self.assertIn("CREATE OR REPLACE FUNCTION clario_private.request_user_id", MIGRATION)
        self.assertNotIn("auth.uid()", MIGRATION)
        self.assertNotIn("auth.jwt()", MIGRATION)
        self.assertIn("CREATE TABLE IF NOT EXISTS clario_private.backend_oidc_issuers", MIGRATION)
        self.assertIn("trusted.issuer = (clario_private.request_claim('iss'))", MIGRATION)
        self.assertIn("id::text = (clario_private.request_claim('document_id'))", MIGRATION)
        self.assertIn("patient_id::text = (clario_private.request_claim('patient_id'))", MIGRATION)

    def test_authenticated_users_have_no_storage_write_or_document_status_privileges(self):
        self.assertIn(
            "REVOKE ALL ON TABLE public.medical_documents FROM PUBLIC, anon, authenticated",
            MIGRATION,
        )
        self.assertIn("REVOKE ALL ON TABLE storage.objects FROM clario_backend", MIGRATION)
        self.assertIn("GRANT SELECT, INSERT, DELETE ON TABLE storage.objects TO clario_backend", MIGRATION)
        self.assertNotRegex(MIGRATION, r"GRANT\s+UPDATE\s+ON TABLE storage\.objects")
        self.assertNotRegex(MIGRATION, r"GRANT\s+(?:INSERT|UPDATE|DELETE|ALL).*?TO authenticated")

        delete_guard = policy_body("clario_medical_documents_storage_delete_guard")
        self.assertIn("(clario_private.request_claim('action')) = 'cleanup'", delete_guard)
        self.assertIn("document.upload_status IN ('uploading', 'failed', 'cleanup_required')", delete_guard)

    def test_patient_owner_policies_and_expected_schema_are_documented(self):
        self.assertIn("Expected public.patients to exist before this migration", MIGRATION)
        self.assertIn("CREATE POLICY clario_patients_owner_guard", MIGRATION)
        self.assertIn("owner_user_id = (SELECT clario_private.request_user_id())", MIGRATION)
        self.assertIn("CREATE POLICY clario_patients_insert_owned", MIGRATION)


def policy_body(name: str) -> str:
    match = re.search(
        rf"CREATE POLICY {re.escape(name)}\b(?P<body>.*?);",
        MIGRATION,
        flags=re.DOTALL,
    )
    if not match:
        raise AssertionError(f"Policy {name} is missing")
    return match.group("body")


if __name__ == "__main__":
    unittest.main()
