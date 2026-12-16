"""
Firebase Storage — file upload and signed URL generation.
Falls back to local filesystem storage in development.
"""
import os
import logging
from datetime import timedelta
from typing import Optional

logger = logging.getLogger(__name__)


def _get_bucket():
    """Returns Firebase Storage bucket or None if not configured."""
    try:
        from firebase_admin import storage
        from app.core.config import settings
        from app.infrastructure.firebase.fcm import _init_firebase

        if not _init_firebase():
            return None
        if not settings.FIREBASE_STORAGE_BUCKET:
            return None
        return storage.bucket(settings.FIREBASE_STORAGE_BUCKET)
    except Exception as e:
        logger.warning("Firebase Storage unavailable: %s", e)
        return None


def upload_file(storage_key: str, content: bytes, content_type: str) -> bool:
    """Upload file bytes to Firebase Storage. Returns True on success."""
    bucket = _get_bucket()
    if not bucket:
        # Dev fallback — save to local uploads/ folder
        _save_local(storage_key, content)
        return True
    try:
        blob = bucket.blob(storage_key)
        blob.upload_from_string(content, content_type=content_type)
        logger.info("Uploaded to Firebase Storage: %s", storage_key)
        return True
    except Exception as e:
        logger.warning("Firebase upload failed: %s — saving locally", e)
        _save_local(storage_key, content)
        return True


def generate_signed_url(storage_key: str, expiration_seconds: int = 300) -> str:
    """Generate a time-limited signed URL for secure download."""
    bucket = _get_bucket()
    if not bucket:
        # Dev fallback — return local URL
        return f"http://localhost:8000/dev-files/{storage_key}"
    try:
        blob = bucket.blob(storage_key)
        url = blob.generate_signed_url(
            expiration=timedelta(seconds=expiration_seconds),
            method="GET",
            version="v4",
        )
        return url
    except Exception as e:
        logger.warning("Signed URL generation failed: %s", e)
        return f"http://localhost:8000/dev-files/{storage_key}"


def _save_local(storage_key: str, content: bytes) -> None:
    """Dev fallback: save file locally under backend/uploads/"""
    path = os.path.join("uploads", storage_key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(content)
    logger.info("Saved locally: %s", path)
