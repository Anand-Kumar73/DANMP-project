from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime
import enum


class FileCategoryEnum(str, enum.Enum):
    KYC_DOCUMENT = "KYC_DOCUMENT"
    INVOICE = "INVOICE"
    REPORT = "REPORT"
    AVATAR = "AVATAR"
    ANNOUNCEMENT = "ANNOUNCEMENT"
    OTHER = "OTHER"


class FileResponse(BaseModel):
    id: UUID
    uploader_id: UUID
    original_filename: str
    mime_type: str
    file_size_bytes: int
    category: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SignedUrlResponse(BaseModel):
    download_url: str
    expires_in_seconds: int = 300


class AnnouncementResponse(BaseModel):
    id: UUID
    title: str
    file_id: UUID
    uploader_name: Optional[str] = None
    created_at: datetime
