"""
Firebase Cloud Messaging (FCM) — push notification sender.
Initializes Firebase Admin SDK once on first use.
Gracefully skips if credentials not configured.
"""
import logging
from typing import Optional

logger = logging.getLogger(__name__)

_firebase_initialized = False


def _init_firebase() -> bool:
    global _firebase_initialized
    if _firebase_initialized:
        return True
    try:
        import firebase_admin
        from firebase_admin import credentials
        from app.core.config import settings

        if not settings.FIREBASE_CREDENTIALS_PATH:
            logger.warning("FIREBASE_CREDENTIALS_PATH not set — FCM disabled")
            return False

        if not firebase_admin._apps:
            cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
            firebase_admin.initialize_app(cred)

        _firebase_initialized = True
        logger.info("Firebase Admin SDK initialized")
        return True
    except Exception as e:
        logger.warning("Firebase init failed: %s — FCM disabled", e)
        return False


def send_push_notification(
    token: str,
    title: str,
    body: str,
    data: Optional[dict] = None,
) -> bool:
    """
    Send FCM push to a single device token.
    Returns True on success, False on failure.
    Marks token as revoked if UnregisteredError is returned.
    """
    if not _init_firebase():
        return False
    try:
        from firebase_admin import messaging

        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data={k: str(v) for k, v in (data or {}).items()},
            token=token,
        )
        messaging.send(message)
        return True
    except Exception as e:
        error_str = str(e)
        if "UNREGISTERED" in error_str or "registration-token-not-registered" in error_str:
            logger.info("FCM token expired/unregistered: %s", token[:20])
            _revoke_token(token)
        else:
            logger.warning("FCM send failed: %s", e)
        return False


def _revoke_token(token: str) -> None:
    """Mark token as inactive in DB (import here to avoid circular deps)."""
    try:
        from app.infrastructure.database import SessionLocal
        from app.repositories.notification_repo import revoke_device_token
        db = SessionLocal()
        revoke_device_token(db, token)
        db.close()
    except Exception as e:
        logger.warning("Could not revoke token in DB: %s", e)


def send_push_to_user(user_id: str, title: str, body: str, route: str = "/") -> int:
    """
    Send push to ALL active device tokens of a user.
    Returns count of successful sends.
    """
    if not _init_firebase():
        return 0
    try:
        from app.infrastructure.database import SessionLocal
        from app.repositories.notification_repo import get_active_tokens_for_user
        from uuid import UUID
        db = SessionLocal()
        tokens = get_active_tokens_for_user(db, UUID(user_id))
        db.close()

        sent = 0
        for token in tokens:
            success = send_push_notification(token, title, body, {"route": route})
            if success:
                sent += 1
        return sent
    except Exception as e:
        logger.warning("send_push_to_user failed: %s", e)
        return 0
