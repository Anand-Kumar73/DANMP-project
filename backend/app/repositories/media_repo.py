from sqlalchemy.orm import Session
from uuid import UUID

from app.models.media import File, FileCategory


def save_file_metadata(
    db: Session,
    uploader_id: UUID,
    original_filename: str,
    storage_key: str,
    mime_type: str,
    file_size_bytes: int,
    category: FileCategory,
) -> File:
    f = File(
        uploader_id=uploader_id,
        original_filename=original_filename,
        storage_key=storage_key,
        mime_type=mime_type,
        file_size_bytes=file_size_bytes,
        category=category,
    )
    db.add(f)
    db.commit()
    db.refresh(f)
    return f


def get_file_by_id(db: Session, file_id: UUID) -> File | None:
    return db.query(File).filter(File.id == file_id).first()


def get_files_for_user(db: Session, uploader_id: UUID) -> list[File]:
    return db.query(File).filter(File.uploader_id == uploader_id).order_by(File.created_at.desc()).all()


def get_announcement_files(db: Session) -> list[File]:
    return (
        db.query(File)
        .filter(File.category == FileCategory.ANNOUNCEMENT)
        .order_by(File.created_at.desc())
        .limit(50)
        .all()
    )
