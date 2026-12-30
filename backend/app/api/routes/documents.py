import asyncio

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status

from app.api.dependencies import get_current_user
from app.schemas.auth import AuthenticatedUser

from app.services.document_service import (
    extract_pdf_text,
    parse_medical_results,
)

router = APIRouter(prefix="/documents", tags=["Documents"])

MAX_FILE_SIZE = 10 * 1024 * 1024

@router.post("/extract")
async def extract_document(
    response: Response,
    file: UploadFile = File(...),
    _user: AuthenticatedUser = Depends(get_current_user),
): 
    response.headers["Cache-Control"] = "no-store"
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF files are supported."
        )


    file_content = await file.read(MAX_FILE_SIZE + 1)

    if not file_content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty."
        )

    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="PDF must be 10MB or smaller."
        )

    try:
        extraction = await asyncio.to_thread(
            extract_pdf_text,
            file_content
        )

        if not extraction["has_text"]:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="No selectable text found. This PDF may require OCR."
            )

        parsed_results = await asyncio.to_thread(
            parse_medical_results,
            extraction["text"]
        )

        return {
            "page_count": extraction["page_count"],
            "extracted_text": extraction["text"],
            **parsed_results,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error
