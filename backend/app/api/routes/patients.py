import asyncio
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_auth_context
from app.schemas.auth import RequestAuthContext
from app.schemas.patient import PatientCreateRequest, PatientResponse
from app.services.patient_service import (
    create_owned_patient,
    get_owned_patient,
    list_owned_patients,
)


router = APIRouter(prefix="/patients", tags=["Patients"])


@router.get("", response_model=list[PatientResponse])
async def list_patients(
    auth_context: RequestAuthContext = Depends(get_auth_context),
) -> list[PatientResponse]:
    records = await asyncio.to_thread(
        list_owned_patients,
        auth_context.user,
        auth_context.access_token.get_secret_value(),
    )
    return [PatientResponse.model_validate(record) for record in records]


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
async def create_patient(
    request: PatientCreateRequest,
    auth_context: RequestAuthContext = Depends(get_auth_context),
) -> PatientResponse:
    record = await asyncio.to_thread(
        create_owned_patient,
        auth_context.user,
        auth_context.access_token.get_secret_value(),
        request.display_name,
        request.relationship,
    )
    return PatientResponse.model_validate(record)


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient(
    patient_id: UUID,
    auth_context: RequestAuthContext = Depends(get_auth_context),
) -> PatientResponse:
    record = await asyncio.to_thread(
        get_owned_patient,
        patient_id,
        auth_context.user,
        auth_context.access_token.get_secret_value(),
    )
    return PatientResponse.model_validate(record)
