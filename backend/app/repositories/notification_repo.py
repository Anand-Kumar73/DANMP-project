from sqlalchemy.orm import Session
from typing import Optional
from uuid import UUID

from app.models.notification import DeviceToken, Notification, NotificationPreference, NotificationType


def register_device_token(db: Session, user_id: UUID, token: str) -> DeviceToken:
    existing = db.query(DeviceToken).filter(DeviceToken.token == token).first()
    if existing:
        existing.user_id = user_id
        existing.is_active = True
        db.commit()
        return existing
    dt = DeviceToken(user_id=user_id, token=token)
    db.add(dt)
    db.commit()
    db.refresh(dt)
    return dt


def revoke_device_token(db: Session, token: str) -> None:
    db.query(DeviceToken).filter(DeviceToken.token == token).update({"is_active": False})
    db.commit()


def get_active_tokens_for_user(db: Session, user_id: UUID) -> list[str]:
    rows = db.query(DeviceToken.token).filter(
        DeviceToken.user_id == user_id,
        DeviceToken.is_active == True,
    ).all()
    return [r.token for r in rows]


def create_notification(
    db: Session,
    user_id: UUID,
    type: NotificationType,
    title: str,
    body: str,
    route: Optional[str] = None,
) -> Notification:
    notif = Notification(user_id=user_id, type=type, title=title, body=body, route=route)
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def get_notifications(
    db: Session,
    user_id: UUID,
    page: int = 1,
    page_size: int = 30,
) -> tuple[list[Notification], int, int]:
    query = db.query(Notification).filter(Notification.user_id == user_id)
    total = query.count()
    unread = query.filter(Notification.is_read == False).count()
    rows = query.order_by(Notification.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return rows, total, unread


def mark_all_read(db: Session, user_id: UUID) -> None:
    db.query(Notification).filter(
        Notification.user_id == user_id,
        Notification.is_read == False,
    ).update({"is_read": True})
    db.commit()


def get_or_create_preferences(db: Session, user_id: UUID) -> NotificationPreference:
    pref = db.query(NotificationPreference).filter(NotificationPreference.user_id == user_id).first()
    if not pref:
        pref = NotificationPreference(user_id=user_id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


def update_preferences(db: Session, user_id: UUID, data: dict) -> NotificationPreference:
    pref = get_or_create_preferences(db, user_id)
    for key, value in data.items():
        if value is not None:
            setattr(pref, key, value)
    db.commit()
    db.refresh(pref)
    return pref
