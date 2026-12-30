import asyncio
import os
from types import SimpleNamespace
from unittest.mock import patch

os.environ["SUPABASE_URL"] = "https://example.supabase.test"
os.environ["SUPABASE_KEY"] = "synthetic-test-key"

import httpx
import pymupdf

from app.main import app
from app.services import auth_services

USER_ID = "11111111-1111-4111-8111-111111111111"
HEADERS = {"Authorization": "Bearer synthetic-token"}


def make_pdf(text: str) -> bytes:
    with pymupdf.open() as document:
        page = document.new_page()
        if text:
            page.insert_text((72, 72), text)
        return document.tobytes()


async def post_report(content: bytes, mime: str = "application/pdf", headers=None):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(
            "/documents/extract",
            headers=headers,
            files={"file": ("report.pdf", content, mime)},
        )


def verified_user():
    return SimpleNamespace(user=SimpleNamespace(id=USER_ID))


def test_extraction_requires_authentication():
    response = asyncio.run(post_report(make_pdf("Hemoglobin: 13.5 g/dL")))
    assert response.status_code == 401


def test_extracts_numeric_results_without_storage():
    pdf = make_pdf("Hemoglobin: 13.5 g/dL\nReference Range: 12-16 g/dL")
    with patch.object(auth_services.supabase.auth, "get_user", return_value=verified_user()):
        response = asyncio.run(post_report(pdf, headers=HEADERS))
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert body["page_count"] == 1
    assert body["total_results"] == 1
    assert body["results"][0]["test_name"] == "Hemoglobin"
    assert body["results"][0]["value"] == "13.5"
    assert body["results"][0]["flag"] == "normal"


def test_rejects_unsupported_invalid_and_scanned_reports():
    with patch.object(auth_services.supabase.auth, "get_user", return_value=verified_user()):
        wrong_type = asyncio.run(post_report(b"image", "image/png", HEADERS))
        invalid = asyncio.run(post_report(b"not a PDF", headers=HEADERS))
        blank = asyncio.run(post_report(make_pdf(""), headers=HEADERS))
    assert wrong_type.status_code == 415
    assert invalid.status_code == 422
    assert blank.status_code == 422
    assert "OCR" in blank.json()["detail"]
