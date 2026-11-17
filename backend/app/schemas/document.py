
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DocumentUploadResponse(BaseModel):
    id: UUID
    patient_id: UUID
    original_filename: str
    mime_type: str
    file_size_bytes: int
    processing_status: str
    verification_status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MedicalTestResult(BaseModel):
    test_name: str

    result_type: Literal[
        "numeric",
        "qualitative",
        "susceptibility",
        "titre",
    ]

    value: str
    unit: str | None = None
    reference_range: str | None = None

    flag: Literal[
        "low",
        "normal",
        "high",
        "unknown",
    ] = "unknown"

    interpretation: str | None = None
    source_text: str
    page_number: int | None = Field(default=None, ge=1)


class MedicalExtractionResponse(BaseModel):
    results: list[MedicalTestResult]
    total_results: int
