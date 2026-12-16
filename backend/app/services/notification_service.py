"""
Notification Service — creates in-app record first, then sends FCM push.
Database-first approach: in-app bell works even if FCM fails.
"""
import logging
from sqlalchemy.orm import Session
from uuid import UUID

from app.models.notification import NotificationType, NotificationPreference
from app.repositories import notification_repo
from app.infrastructure.firebase.fcm import send_push_to_user

logger = logging.getLogger(__name__)


def notify(
    db: Session,
    user_id: UUID,
    type: NotificationType,
    title: str,
    body: str,
    route: str = "/",
) -> None:
    """
    1. Check user notification preferences.
    2. Write in-app notification to PostgreSQL (always).
    3. Send FCM push to all active device tokens (if preference enabled).
    """
    # Check preference
    pref = db.query(NotificationPreference).filter(
        NotificationPreference.user_id == user_id
    ).first()

    if pref:
        pref_map = {
            NotificationType.BOOKING_CONFIRMED:  pref.booking_updates,
            NotificationType.BOOKING_CANCELLED:  pref.booking_updates,
            NotificationType.PAYMENT_SETTLED:    pref.payment_updates,
            NotificationType.NEW_MESSAGE:        pref.new_messages,
            NotificationType.PROFILE_VERIFIED:   pref.system_alerts,
            NotificationType.SYSTEM:             pref.system_alerts,
        }
        if not pref_map.get(type, True):
            logger.info("Notification suppressed by user preference: %s", type)
            return

    # Step 1 — persist in-app record
    notification_repo.create_notification(db, user_id, type, title, body, route)

    # Step 2 — send FCM push (non-blocking, errors are caught inside)
    try:
        sent = send_push_to_user(str(user_id), title, body, route)
        if sent:
            logger.info("FCM push sent to %d device(s) for user %s", sent, user_id)
    except Exception as e:
        logger.warning("FCM push failed for user %s: %s", user_id, e)
