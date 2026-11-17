
import re

from app.schemas.document import (
    MedicalExtractionResponse,
    MedicalTestResult,
)

import pymupdf


TITRE_PATTERN = re.compile(r"^(?:<\s*)?\d+\s*:\s*\d+$")

SUSCEPTIBILITY_VALUES = {
    "SENSITIVE",
    "INTERMEDIATE",
    "RESISTANT",
}

MICROBIOLOGY_LABELS = {
    "SPECIMEN SOURCE",
    "GRAM STAIN",
    "CULTURE",
    "ORGANISM",
    "COLONY COUNT",
}

ANTIBIOTIC_GROUPS = {
    "FIRST LINE ANTIBIOTICS",
    "SECOND LINE ANTIBIOTICS",
    "THIRD LINE ANTIBIOTICS",
}



def extract_pdf_text(file_content: bytes) -> dict:
    """Extract text from a PDF file."""

    if not file_content:
        raise ValueError("The uploaded PDF is empty.")

    try:
        with pymupdf.open(
            stream=file_content,
            filetype="pdf"
        ) as document:

            if document.is_encrypted and not document.authenticate(""):
                raise ValueError(
                    "Password-protected PDFs are not supported."
                )

            extracted_pages = [
                page.get_text("text")
                for page in document
            ]

            extracted_text = "\n".join(extracted_pages).strip()

            return {
                "text": extracted_text,
                "page_count": len(document),
                "has_text": bool(extracted_text),
            }

    except pymupdf.FileDataError as error:
        raise ValueError(
            "The uploaded file is not a valid PDF."
        ) from error


def parse_numeric(value: str) -> float:
    """Convert a numeric string into a number."""
    return float(value.replace(",", "").strip())


def determine_flag(
    value: str,
    reference_range: str | None,
) -> str:
    """Compare a numeric result with a simple reference range."""

    if not reference_range:
        return "unknown"

    if "<" in value or ">" in value:
        return "unknown"

    match = re.match(
        r"^\s*(-?\d[\d,]*(?:\.\d+)?)"
        r"\s*(?:-|–|to)\s*"
        r"(-?\d[\d,]*(?:\.\d+)?)",
        reference_range,
        re.IGNORECASE,
    )

    if not match:
        return "unknown"

    try:
        numeric_value = parse_numeric(value)
        lower = parse_numeric(match.group(1))
        upper = parse_numeric(match.group(2))

        if lower > upper:
            return "unknown"

        if numeric_value < lower:
            return "low"

        if numeric_value > upper:
            return "high"

        return "normal"

    except ValueError:
        return "unknown"



def _make_result(
    test_name: str,
    value: str,
    result_type: str,
    source_text: str,
    unit: str | None = None,
    reference_range: str | None = None,
    interpretation: str | None = None,
) -> dict:
    """Create a validated, structured medical result."""

    flag = "unknown"

    if result_type == "numeric" and reference_range:
        flag = determine_flag(value, reference_range)

    result = MedicalTestResult(
        test_name=test_name,
        result_type=result_type,
        value=value,
        unit=unit,
        reference_range=reference_range,
        flag=flag,
        interpretation=interpretation,
        source_text=source_text,
    )

    return result.model_dump()


def _clean_lines(text: str) -> list[str]:
    """Remove blank lines and normalize whitespace."""

    return [
        re.sub(r"\s+", " ", line).strip()
        for line in text.splitlines()
        if line.strip()
    ]


def _parse_widal(lines: list[str]) -> list[dict]:
    """Extract Widal antigen titres from the serology section."""

    results = []

    for index, line in enumerate(lines):
        if not re.match(
            r"^S (?:TYPHI|PARATYPHI)\b.*ANTIGEN",
            line,
            re.IGNORECASE,
        ):
            continue

        if index + 1 >= len(lines):
            continue

        value = lines[index + 1]

        if not TITRE_PATTERN.match(value):
            continue

        reference_range = None

        if (
            index + 2 < len(lines)
            and TITRE_PATTERN.match(lines[index + 2])
        ):
            reference_range = lines[index + 2]

        unit = None

        if (
            index + 3 < len(lines)
            and lines[index + 3].upper() == "TITER"
        ):
            unit = "TITER"

        results.append(
            _make_result(
                test_name=line,
                value=value,
                result_type="titre",
                reference_range=reference_range,
                unit=unit,
                source_text=" | ".join(
                    lines[index:index + 4]
                ),
            )
        )

    return results


def _parse_microbiology(lines: list[str]) -> list[dict]:
    """Extract culture and microbiology findings."""

    results = []

    for index, line in enumerate(lines):
        label = line.upper()

        if label not in MICROBIOLOGY_LABELS:
            continue

        if index + 1 >= len(lines):
            continue

        value = lines[index + 1]

        # Do not interpret section headings as result values.
        if value.upper() in MICROBIOLOGY_LABELS:
            continue

        if value.upper() in ANTIBIOTIC_GROUPS:
            continue

        if label == "COLONY COUNT":
            unit = None

            if (
                index + 2 < len(lines)
                and lines[index + 2].upper() == "CFU/ML"
            ):
                unit = "CFU/mL"

            results.append(
                _make_result(
                    test_name="Colony Count",
                    value=value,
                    unit=unit,
                    result_type="numeric",
                    source_text=" | ".join(
                        lines[index:index + 3]
                    ),
                )
            )

        elif label == "CULTURE":
            results.append(
                _make_result(
                    test_name="Culture",
                    value=value,
                    result_type="qualitative",
                    interpretation=value,
                    source_text=f"{line} | {value}",
                )
            )

        else:
            results.append(
                _make_result(
                    test_name=line.title(),
                    value=value,
                    result_type="qualitative",
                    interpretation=value,
                    source_text=f"{line} | {value}",
                )
            )

    return results


def _parse_susceptibility(lines: list[str]) -> list[dict]:
    """Extract antibiotic names and their reported susceptibility."""

    results = []
    inside_antibiotic_group = False

    for index, line in enumerate(lines):
        upper_line = line.upper()

        if upper_line in ANTIBIOTIC_GROUPS:
            inside_antibiotic_group = True
            continue

        if not inside_antibiotic_group:
            continue

        if upper_line.startswith("METHOD"):
            inside_antibiotic_group = False
            continue

        if (
            upper_line in SUSCEPTIBILITY_VALUES
            and index > 0
        ):
            antibiotic = lines[index - 1]

            if antibiotic.upper() in SUSCEPTIBILITY_VALUES:
                continue

            results.append(
                _make_result(
                    test_name=antibiotic,
                    value=upper_line,
                    result_type="susceptibility",
                    interpretation=upper_line,
                    source_text=f"{antibiotic} | {line}",
                )
            )

    return results


def _parse_simple_numeric_results(lines: list[str]) -> list[dict]:
    """Parse simple lab results written as Name: Value Unit."""

    pattern = re.compile(
        r"^(?P<name>[A-Za-z][A-Za-z0-9 ()/.,+-]*?)"
        r"\s*:\s*"
        r"(?P<value>-?\d[\d,]*(?:\.\d+)?)"
        r"(?:\s+(?P<unit>[A-Za-zµμ/%][A-Za-zµμ/% ]*))?$"
    )

    excluded_names = {
        "PATIENT ID",
        "ACCESSION NO",
        "AGE/SEX",
        "DRAWN",
        "RECEIVED",
        "REPORTED",
        "TEL",
        "ABHA NO",
        "REF. DOCTOR",
        "CLNT.PATIENT ID",
        "CODE/NAME & ADDRESS",
    }

    results = []

    for index, line in enumerate(lines):
        match = pattern.match(line)

        if not match:
            continue

        name = match.group("name").strip()
        value = match.group("value").strip()
        unit = match.group("unit")
        unit = unit.strip() if unit else None

        if name.upper() in excluded_names:
            continue

        # Reject dates, timestamps, and identifier-like values.
        if unit and re.search(r"\d|:", unit):
            continue

        reference_range = None

        if index + 1 < len(lines):
            next_line = lines[index + 1]

            reference_match = re.match(
                r"^Reference\s*Range\s*:\s*(.+)$",
                next_line,
                re.IGNORECASE,
            )

            if reference_match:
                reference_range = reference_match.group(1).strip()

        source_parts = [line]

        if reference_range:
            source_parts.append(
                f"Reference Range: {reference_range}"
            )

        results.append(
            _make_result(
                test_name=name,
                value=value,
                unit=unit,
                reference_range=reference_range,
                result_type="numeric",
                source_text=" | ".join(source_parts),
            )
        )

    return results



def parse_medical_results(text: str) -> dict:
    """
    Parse supported laboratory report sections.

    This parser supports the observed Widal and urine culture
    layout. Unknown report formats are not guessed.
    """

    lines = _clean_lines(text)

    results = []
    results.extend(_parse_widal(lines))
    results.extend(_parse_microbiology(lines))
    results.extend(_parse_susceptibility(lines))
    results.extend(_parse_simple_numeric_results(lines))

    response = MedicalExtractionResponse(
        results=[
            MedicalTestResult.model_validate(result)
            for result in results
        ],
        total_results=len(results),
    )

    return response.model_dump()
