
from app.services.document_service import parse_medical_results


def test_widal_titres():
    text = """
    SEROLOGY
    WIDAL TEST, SERUM
    S TYPHI O ANTIGEN TITRE
    1:80
    < 1:80
    TITER
    S TYPHI H ANTIGEN TITRE
    1:80
    < 1:80
    TITER
    """

    result = parse_medical_results(text)

    titres = [
        item for item in result["results"]
        if item["result_type"] == "titre"
    ]

    assert len(titres) == 2
    assert titres[0]["value"] == "1:80"
    assert titres[0]["reference_range"] == "< 1:80"
    assert titres[0]["flag"] == "unknown"


def test_urine_culture():
    text = """
    MICRO BIOLOGY
    CULTURE, URINE WITH SUSCEPTIBILITY
    SPECIMEN SOURCE
    URINE
    GRAM STAIN
    GRAM NEGATIVE BACILLI
    CULTURE
    POSITIVE
    ORGANISM
    KLEBSIELLA SPECIES
    COLONY COUNT
    >=100000
    CFU/mL
    """

    result = parse_medical_results(text)

    results = result["results"]

    assert any(
        r["test_name"] == "Culture"
        and r["value"] == "POSITIVE"
        for r in results
    )

    assert any(
        r["value"] == "KLEBSIELLA SPECIES"
        for r in results
    )

    assert any(
        r["value"] == ">=100000"
        and r["unit"] == "CFU/mL"
        for r in results
    )


def test_antibiotic_susceptibility():
    text = """
    FIRST LINE ANTIBIOTICS
    COTRIMOXAZOLE
    INTERMEDIATE
    AMPICILLIN
    SENSITIVE
    NALIDIXIC ACID
    RESISTANT
    """

    result = parse_medical_results(text)

    results = result["results"]

    assert len(results) == 3

    assert results[0]["test_name"] == "COTRIMOXAZOLE"
    assert results[0]["result_type"] == "susceptibility"
    assert results[0]["value"] == "INTERMEDIATE"

    assert results[1]["value"] == "SENSITIVE"
    assert results[2]["value"] == "RESISTANT"


def test_patient_metadata_is_ignored():
    text = """
    PATIENT ID: ABC123
    AGE/SEX: 46 Years
    DRAWN: 16/09/2026 15:07:07
    Tel: 9876543210
    """

    result = parse_medical_results(text)

    assert result["total_results"] == 0
