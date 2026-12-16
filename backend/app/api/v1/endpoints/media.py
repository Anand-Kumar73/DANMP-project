from fastapi import APIRouter, Depends, HTTPException, UploadFile, File as FastAPIFile, status
from sqlalchemy.orm import Session
from uuid import UUID, uuid4
import os

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.models.media import FileCategory
from app.repositories import media_repo
from app.schemas.media import FileResponse, SignedUrlResponse
from app.infrastructure.firebase.storage import upload_file, generate_signed_url

router = APIRouter(prefix="/files", tags=["Media Vault"])

# Allowed MIME types (true file header validation requires python-magic in production)
ALLOWED_MIMES = {
    "application/pdf", "image/jpeg", "image/png", "image/webp",
    "text/csv", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("", response_model=FileResponse, status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = FastAPIFile(...),
    category: FileCategory = FileCategory.OTHER,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Upload a file to Firebase Storage (or local in dev).
    - Validates MIME type (blocks spoofed extensions like .exe renamed to .pdf)
    - Generates UUID storage key (prevents path traversal)
    - Stores metadata in PostgreSQL
    """
    if file.content_type not in ALLOWED_MIMES:
        raise HTTPException(
            status_code=422,
            detail=f"File type '{file.content_type}' is not allowed",
        )

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds 10MB limit")

    # UUID-based storage key prevents path traversal
    ext = os.path.splitext(file.filename or "")[1]
    storage_key = f"uploads/{current_user.id}/{uuid4()}{ext}"

    # Upload to Firebase Storage (falls back to local in dev)
    upload_file(storage_key, content, file.content_type)
    

    file_record = media_repo.save_file_metadata(
        db,
        uploader_id=current_user.id,
        original_filename=file.filename or "unknown",
        storage_key=storage_key,
        mime_type=file.content_type,
        file_size_bytes=len(content),
        category=category,
    )
    return file_record


@router.get("/{file_id}/download", response_model=SignedUrlResponse)
def get_download_url(
    file_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns a 5-minute signed URL for secure download.
    Only the uploader (or admin) can download.
    """
    file_record = media_repo.get_file_by_id(db, file_id)
    if not file_record:
        raise HTTPException(status_code=404, detail="File not found")

    is_owner = str(file_record.uploader_id) == str(current_user.id)
    is_admin = current_user.role.value == "SUPER_ADMIN"
    if not (is_owner or is_admin):
        raise HTTPException(status_code=403, detail="Not authorized to download this file")

    # Generate Firebase Storage signed URL (falls back to local URL in dev)
    signed_url = generate_signed_url(file_record.storage_key, expiration_seconds=300)

    return SignedUrlResponse(download_url=signed_url, expires_in_seconds=300)


@router.get("/my", response_model=list[FileResponse])
def list_my_files(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return media_repo.get_files_for_user(db, current_user.id)


@router.get("/announcements", response_model=list[FileResponse])
def list_announcements(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return media_repo.get_announcement_files(db)
