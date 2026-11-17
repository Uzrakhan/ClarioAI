# Supabase patient and document security setup

## Current repository state

`202611100001_create_medical_documents.sql` grants ordinary `authenticated`
users document inserts and upload-status updates. Do not apply that migration
alone. `202611130001_secure_patient_and_document_access.sql` is a follow-up
hardening migration; it removes those permissions and replaces the policies.
The follow-up expects the existing `public.patients` table to have `id uuid`,
`owner_user_id uuid`, `display_name text`, `relationship text`, and
`created_at timestamptz`. It aborts if those columns are missing or have
different types. The patient table's schema was not originally created in this
repository.

Before applying migrations to any Supabase project, inspect its migration
history and the actual patient table. Apply the original document migration
only together with the hardening migration, and do so before enabling any
client document writes. Never edit an already-applied migration to try to
change a database that has recorded it as applied.

## Backend-only Storage authorization

The hardening migration creates a `clario_backend` Postgres role with
`NOLOGIN`, `NOINHERIT`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, and
`NOBYPASSRLS`, then grants that role to Supabase's `authenticator`. The role is
not a service-role replacement with broad privileges: its table grants cover
only patient/document reads, scoped document insert/status columns, Storage
object select/insert/delete, and no Storage object update. RLS still applies.

FastAPI must not upload with a service-role key or the ordinary caller JWT. The
planned flow is:

1. FastAPI verifies the normal Supabase Auth JWT and checks patient ownership
   with the caller-scoped PostgREST client.
2. FastAPI creates a very short-lived JWT from a separately operated custom
   OIDC issuer. It uses the verified Supabase user UUID as `sub`,
   `role: clario_backend`, and exact `patient_id`, `document_id`, and `action`
   claims. The allowed actions are enumerated in the migration policies.
3. Supabase's Data API and Storage validate that token through the registered
   OIDC discovery/JWKS configuration. Postgres RLS checks issuer, role, user,
   patient, document, action, path, and lifecycle status.
4. FastAPI never returns this internal scoped JWT to either client. Web and
   Android continue to use only ordinary Supabase Auth access tokens.

Supabase documents third-party OIDC JWT support for the Data API and Storage,
with asymmetric signing, a `kid`, an issuer discovery URL, and a `role` claim.
The issuer must be registered outside this repository in Supabase Dashboard →
Authentication → Sign In / Providers → Third-Party Auth. Custom OIDC provider
configuration is not represented in `supabase/config.toml`. The database
migration deliberately leaves the trusted-issuer table empty, so all
`clario_backend` RLS operations fail closed until the administrator has
registered and reviewed the issuer.

Policies read `sub` and other claims through narrow `clario_private` helpers
backed by the verified request settings. This avoids a hosted-Supabase
permission trap: custom roles may lack `USAGE` on the managed `auth` schema,
which can make direct `auth.uid()` / `auth.jwt()` calls fail. The helpers expose
only claims already verified by the Data API or Storage request, not Auth
tables or credentials.

After registering the issuer, add its exact HTTPS issuer URL to the protected
database configuration table using an administrator-controlled migration or
reviewed SQL operation:

```sql
INSERT INTO clario_private.backend_oidc_issuers (issuer)
VALUES ('https://<your-backend-oidc-issuer>')
ON CONFLICT (issuer) DO UPDATE SET enabled = true;
```

Do not use the Supabase legacy JWT secret to mint these tokens. Keep the
issuer's asymmetric private signing key in server-side secret storage only.
Rotate keys with overlap, and allow for Supabase's documented JWKS refresh
delay (up to 30 minutes). Do not issue the scoped token until role grants,
issuer registration, policy behavior, and failure cleanup have passed a
non-production integration test.

## Required non-production integration tests

- An ordinary `authenticated` JWT cannot insert a `medical_documents` row or
  update any status column through PostgREST.
- The same ordinary JWT cannot upload, update, or delete an object in
  `medical-documents` through Storage, including if older permissive policies
  exist.
- A valid scoped backend token can insert only its exact user/patient/document
  metadata row, upload only the matching generated path, and perform only its
  stated status transition.
- A token with another patient, document, action, issuer, role, or expired time
  is denied by both PostgREST and Storage.
- Ordinary users cannot read an object until `upload_status = 'uploaded'` and
  `verification_status = 'verified'` and the patient owner matches.
- The backend role cannot update Storage objects, delete metadata, or access a
  second patient's records.

The repository's migration tests are static policy-contract checks, not a
substitute for these Supabase integration tests. No production migration or
Supabase dashboard setting was changed as part of this work.
