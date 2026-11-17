import os
import unittest
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import patch
from uuid import UUID

os.environ["SUPABASE_URL"] = "https://example.supabase.test"
os.environ["SUPABASE_KEY"] = "synthetic-publishable-test-key"

from fastapi import FastAPI

from app.api.routes.patients import router
from app.services import auth_services, patient_service
from asgi_test_client import ASGITestClient


USER_A = UUID("11111111-1111-4111-8111-111111111111")
USER_B = UUID("22222222-2222-4222-8222-222222222222")
PATIENT_A = UUID("33333333-3333-4333-8333-333333333333")
PATIENT_B = UUID("44444444-4444-4444-8444-444444444444")
ACCESS_TOKEN = "synthetic-user-a-access-token"
CREATED_AT = "2026-11-13T12:00:00+00:00"


class PatientQuery:
    def __init__(self, rows=None, one=None):
        self.rows = rows or []
        self.one = one
        self.filters = []
        self.inserted = None
        self.single_result = False

    def select(self, _columns):
        return self

    def eq(self, column, value):
        self.filters.append((column, value))
        return self

    def order(self, _column, desc=False):
        self.desc = desc
        return self

    def limit(self, _count):
        return self

    def insert(self, values):
        self.inserted = values
        return self

    def single(self):
        self.single_result = True
        return self

    def execute(self):
        if self.single_result:
            return SimpleNamespace(data=self.one)
        return SimpleNamespace(data=self.rows)


class PatientClient:
    def __init__(self, query):
        self.query = query

    def table(self, _table):
        return self.query


def scoped_client(query, seen_tokens):
    @contextmanager
    def scope(token):
        seen_tokens.append(token)
        yield PatientClient(query)

    return scope


def row(patient_id, owner_id, display_name):
    return {
        "id": str(patient_id),
        "owner_user_id": str(owner_id),
        "display_name": display_name,
        "relationship": "Self",
        "created_at": CREATED_AT,
    }


class PatientRouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = FastAPI()
        self.app.include_router(router)
        self.client = ASGITestClient(self.app, timeout=2)

    async def request(self, path, method="GET", body=None):
        # The project ASGI helper intentionally supports GET only. These route
        # checks use a tiny direct ASGI request for POST via the helper below.
        if method == "GET":
            return await self.client.get(path, headers={"Authorization": f"Bearer {ACCESS_TOKEN}"})
        return await request_json(self.app, path, body, {"Authorization": f"Bearer {ACCESS_TOKEN}"})

    async def test_user_a_patient_list_is_filtered_by_verified_owner(self):
        query = PatientQuery(rows=[row(PATIENT_A, USER_A, "Synthetic Patient A")])
        seen_tokens = []
        verified = SimpleNamespace(user=SimpleNamespace(id=str(USER_A)))
        with (
            patch.object(auth_services.supabase.auth, "get_user", return_value=verified),
            patch.object(patient_service, "user_scoped_postgrest_client", scoped_client(query, seen_tokens)),
        ):
            response = await self.request(f"/patients?user_id={USER_B}")

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["id"] for item in response.json()], [str(PATIENT_A)])
        self.assertEqual(query.filters, [("owner_user_id", str(USER_A))])
        self.assertEqual(seen_tokens, [ACCESS_TOKEN])

    async def test_user_a_cannot_read_user_b_patient(self):
        query = PatientQuery(rows=[])
        seen_tokens = []
        verified = SimpleNamespace(user=SimpleNamespace(id=str(USER_A)))
        with (
            patch.object(auth_services.supabase.auth, "get_user", return_value=verified),
            patch.object(patient_service, "user_scoped_postgrest_client", scoped_client(query, seen_tokens)),
        ):
            response = await self.request(f"/patients/{PATIENT_B}")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(query.filters, [("id", str(PATIENT_B)), ("owner_user_id", str(USER_A))])
        self.assertEqual(seen_tokens, [ACCESS_TOKEN])

    async def test_create_derives_owner_from_verified_identity(self):
        query = PatientQuery(one=row(PATIENT_A, USER_A, "Synthetic Patient A"))
        seen_tokens = []
        verified = SimpleNamespace(user=SimpleNamespace(id=str(USER_A)))
        with (
            patch.object(auth_services.supabase.auth, "get_user", return_value=verified),
            patch.object(patient_service, "user_scoped_postgrest_client", scoped_client(query, seen_tokens)),
        ):
            response = await self.request(
                "/patients",
                method="POST",
                body={"display_name": " Synthetic Patient A ", "relationship": " Self "},
            )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(query.inserted, {
            "owner_user_id": str(USER_A),
            "display_name": "Synthetic Patient A",
            "relationship": "Self",
        })
        self.assertNotIn("owner_user_id", response.json())
        self.assertEqual(seen_tokens, [ACCESS_TOKEN])

    async def test_create_rejects_client_supplied_owner_id(self):
        verified = SimpleNamespace(user=SimpleNamespace(id=str(USER_A)))
        with patch.object(auth_services.supabase.auth, "get_user", return_value=verified):
            response = await self.request(
                "/patients",
                method="POST",
                body={
                    "display_name": "Synthetic Patient A",
                    "relationship": "Self",
                    "owner_user_id": str(USER_B),
                },
            )

        self.assertEqual(response.status_code, 422)


async def request_json(app, path, body, headers):
    import asyncio
    import json
    from urllib.parse import urlsplit
    from asgi_test_client import ASGIResponse

    parsed = urlsplit(path)
    sent = []
    delivered = False
    payload = json.dumps(body).encode()

    async def receive():
        nonlocal delivered
        if not delivered:
            delivered = True
            return {"type": "http.request", "body": payload, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        sent.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.3"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": parsed.path,
        "raw_path": parsed.path.encode("ascii"),
        "query_string": parsed.query.encode("ascii"),
        "root_path": "",
        "headers": [
            (b"content-type", b"application/json"),
            *[(key.lower().encode("latin-1"), value.encode("latin-1")) for key, value in headers.items()],
        ],
        "client": ("testclient", 1234),
        "server": ("testserver", 80),
    }
    await asyncio.wait_for(app(scope, receive, send), timeout=2)
    return ASGIResponse(sent)


if __name__ == "__main__":
    unittest.main()
