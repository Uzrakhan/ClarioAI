
import pymupdf

from app.services.document_service import extract_pdf_text


def test_extract_pdf_text():
    # Generate a sample PDF in memory
    document = pymupdf.open()
    page = document.new_page()

    page.insert_text(
        (72, 72),
        "Patient Report\nHemoglobin: 13.5 g/dL\nReference Range: 12-16 g/dL"
    )

    pdf_bytes = document.tobytes()
    document.close()

    result = extract_pdf_text(pdf_bytes)

    assert result["page_count"] == 1
    assert result["has_text"] is True
    assert "Hemoglobin" in result["text"]
    assert "13.5 g/dL" in result["text"]


def test_empty_pdf():
    try:
        extract_pdf_text(b"")
        assert False, "Expected ValueError"
    except ValueError:
        pass
