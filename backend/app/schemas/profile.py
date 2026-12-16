from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime
import enum


class VerificationStatusEnum(str, enum.Enum):
    UNVERIFIED = "UNVERIFIED"
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"


class ProfileUpdate(BaseModel):
    bio: Optional[str] = None
    phone: Optional[str] = None
    graduation_year: Optional[str] = None
    department: Optional[str] = None


class VerificationRequest(BaseModel):
    document_file_id: Optional[str] = None
    notes: Optional[str] = None


class ProfileResponse(BaseModel):
    id: UUID
    user_id: UUID
    bio: Optional[str] = None
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    verification_status: str
    verification_tier: Optional[str] = None
    graduation_year: Optional[str] = None
    department: Optional[str] = None
    # Joined from users
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None

    model_config = {"from_attributes": True}


class NetworkMemberResponse(BaseModel):
    """Used by SELF JOIN query on user_profiles."""
    user_id: UUID
    user_name: str
    user_email: str
    sponsor_name: Optional[str] = None   # referring user's name
    verification_status: str
    department: Optional[str] = None
    graduation_year: Optional[str] = None
