from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class PatientCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    display_name: str = Field(min_length=1, max_length=120)
    relationship: str = Field(min_length=1, max_length=80)

    @field_validator("display_name", "relationship")
    @classmethod
    def trim_nonempty_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Field must not be blank.")
        return normalized


class PatientResponse(BaseModel):
    id: UUID
    display_name: str
    relationship: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
