
from app.services.document_service import parse_medical_results


def test_normal_result():
    text = """
    Hemoglobin: 13.5 g/dL
    Reference Range: 12-16 g/dL
    """

    result = parse_medical_results(text)

    assert result["total_results"] == 1
    assert result["results"][0]["test_name"] == "Hemoglobin"
    assert result["results"][0]["value"] == "13.5"
    assert result["results"][0]["unit"] == "g/dL"
    assert result["results"][0]["flag"] == "normal"


def test_high_result():
    text = """
    WBC: 12,000 cells/uL
    Reference Range: 4,000-11,000 cells/uL
    """

    result = parse_medical_results(text)

    assert result["results"][0]["flag"] == "high"


def test_low_result():
    text = """
    Hemoglobin: 10.5 g/dL
    Reference Range: 12-16 g/dL
    """

    result = parse_medical_results(text)

    assert result["results"][0]["flag"] == "low"


def test_missing_reference_range():
    text = """
    Platelets: 250000 cells/uL
    """

    result = parse_medical_results(text)

    assert result["results"][0]["flag"] == "unknown"
    assert result["results"][0]["reference_range"] is None


def test_empty_text():
    result = parse_medical_results("")

    assert result["total_results"] == 0
    assert result["results"] == []
