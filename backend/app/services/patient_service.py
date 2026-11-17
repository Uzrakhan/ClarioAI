from dataclasses import dataclass
from datetime import datetime
from typing import NoReturn
from uuid import UUID

from fastapi import HTTPException, status
from postgrest import APIError

from app.core.supabase import user_scoped_postgrest_client
from app.services.auth_services import AuthenticatedUser


@dataclass(frozen=True)
class AuthorizedPatient:
    id: UUID
    owner_user_id: UUID


_PATIENT_NOT_FOUND = "Patient not found or access denied."
_PATIENT_COLUMNS = "id,owner_user_id,display_name,relationship,created_at"


def _raise_patient_query_error(exc: Exception, *, creating: bool = False) -> NoReturn:
    if isinstance(exc, APIError):
        if exc.code == "42501":
            if creating:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Patient could not be created.",
                ) from None
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Patient access could not be verified.",
            ) from None
        if creating and exc.code == "23514":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Patient details are invalid.",
            ) from None
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Patient service is temporarily unavailable.",
    ) from None


def _patient_record(row: object) -> dict[str, object]:
    if not isinstance(row, dict):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient data could not be verified.",
        )
    try:
        return {
            "id": UUID(str(row["id"])),
            "owner_user_id": UUID(str(row["owner_user_id"])),
            "display_name": str(row["display_name"]),
            "relationship": str(row["relationship"]),
            "created_at": datetime.fromisoformat(str(row["created_at"]).replace("Z", "+00:00")),
        }
    except (KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient data could not be verified.",
        ) from None


def list_owned_patients(user: AuthenticatedUser, access_token: str) -> list[dict[str, object]]:
    """List only patients owned by the Supabase-verified user, under their JWT/RLS."""
    try:
        with user_scoped_postgrest_client(access_token) as client:
            response = (
                client.table("patients")
                .select(_PATIENT_COLUMNS)
                .eq("owner_user_id", str(user.id))
                .order("created_at", desc=True)
                .execute()
            )
    except Exception as exc:
        _raise_patient_query_error(exc)

    if not isinstance(response.data, list):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient data could not be verified.",
        )
    records = [_patient_record(row) for row in response.data]
    if any(record["owner_user_id"] != user.id for record in records):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient ownership could not be verified.",
        )
    return records


def create_owned_patient(
    user: AuthenticatedUser,
    access_token: str,
    display_name: str,
    relationship: str,
) -> dict[str, object]:
    """Create a patient with ownership derived exclusively from verified identity."""
    try:
        with user_scoped_postgrest_client(access_token) as client:
            response = (
                client.table("patients")
                .insert({
                    "owner_user_id": str(user.id),
                    "display_name": display_name,
                    "relationship": relationship,
                })
                .select(_PATIENT_COLUMNS)
                .single()
                .execute()
            )
    except Exception as exc:
        _raise_patient_query_error(exc, creating=True)

    record = _patient_record(response.data)
    if record["owner_user_id"] != user.id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient ownership could not be verified.",
        )
    return record


def get_owned_patient(
    patient_id: UUID,
    user: AuthenticatedUser,
    access_token: str,
) -> dict[str, object]:
    """Return one RLS-visible patient only when its owner matches the verified user."""
    try:
        with user_scoped_postgrest_client(access_token) as client:
            response = (
                client.table("patients")
                .select(_PATIENT_COLUMNS)
                .eq("id", str(patient_id))
                .eq("owner_user_id", str(user.id))
                .limit(1)
                .execute()
            )
    except Exception as exc:
        if isinstance(exc, APIError) and exc.code == "42501":
            raise HTTPException(status_code=404, detail=_PATIENT_NOT_FOUND) from None
        _raise_patient_query_error(exc)

    if not isinstance(response.data, list):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient data could not be verified.",
        )
    if not response.data:
        raise HTTPException(status_code=404, detail=_PATIENT_NOT_FOUND)
    record = _patient_record(response.data[0])
    if record["id"] != patient_id or record["owner_user_id"] != user.id:
        raise HTTPException(status_code=404, detail=_PATIENT_NOT_FOUND)
    return record


def authorize_patient(
    patient_id: UUID,
    user: AuthenticatedUser,
    access_token: str,
) -> AuthorizedPatient:
    """Return a patient only when the verified user owns the RLS-visible row."""
    try:
        with user_scoped_postgrest_client(access_token) as client:
            response = (
                client.table("patients")
                .select("id,owner_user_id")
                .eq("id", str(patient_id))
                .eq("owner_user_id", str(user.id))
                .limit(1)
                .execute()
            )
    except APIError as exc:
        if exc.code == "42501":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=_PATIENT_NOT_FOUND,
            ) from None
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient access could not be verified.",
        ) from None
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient access could not be verified.",
        ) from None

    rows = response.data
    if not isinstance(rows, list):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient access could not be verified.",
        )
    if not rows:
        # RLS may intentionally hide a row the caller is not allowed to see.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=_PATIENT_NOT_FOUND,
        )

    row = rows[0]
    if not isinstance(row, dict):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient ownership could not be verified.",
        )
    try:
        row_id = UUID(str(row["id"]))
        owner_user_id = UUID(str(row["owner_user_id"]))
    except (KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Patient ownership could not be verified.",
        ) from None

    if owner_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=_PATIENT_NOT_FOUND,
        )

    return AuthorizedPatient(id=row_id, owner_user_id=owner_user_id)
