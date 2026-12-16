from sqlalchemy import Column, String, DateTime, BigInteger, ForeignKey, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum

from app.infrastructure.database import Base


class FileCategory(str, enum.Enum):
    KYC_DOCUMENT = "KYC_DOCUMENT"
    INVOICE = "INVOICE"
    REPORT = "REPORT"
    AVATAR = "AVATAR"
    ANNOUNCEMENT = "ANNOUNCEMENT"
    OTHER = "OTHER"


class File(Base):
    __tablename__ = "files"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    uploader_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    original_filename = Column(String(500), nullable=False)
    storage_key = Column(String(500), unique=True, nullable=False)   # UUID-based key in Firebase Storage
    mime_type = Column(String(255), nullable=False)
    file_size_bytes = Column(BigInteger, nullable=False)
    category = Column(SAEnum(FileCategory), default=FileCategory.OTHER, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    uploader = relationship("User")
