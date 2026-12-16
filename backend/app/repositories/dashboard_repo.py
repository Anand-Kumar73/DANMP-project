from sqlalchemy.orm import Session
from sqlalchemy import func, case
from uuid import UUID

from app.models.user import User
from app.models.booking import Booking, BookingStatus
from app.models.wallet import Wallet
from app.models.catalog import CatalogItem
from app.models.notification import Notification


def get_booking_summary(db: Session, user_id: UUID, role: str) -> dict:
    """
    INNER JOIN across bookings + users, scoped by role.
    Providers see bookings where they are the provider.
    Users see bookings they made.
    """
    if role == "PROVIDER":
        q = db.query(Booking).filter(Booking.provider_id == user_id)
    elif role == "SUPER_ADMIN" or role == "MODERATOR":
        q = db.query(Booking)
    else:
        q = db.query(Booking).filter(Booking.user_id == user_id)

    total = q.count()
    confirmed = q.filter(Booking.status == BookingStatus.CONFIRMED).count()
    completed = q.filter(Booking.status == BookingStatus.COMPLETED).count()
    cancelled = q.filter(Booking.status == BookingStatus.CANCELLED).count()

    return {"total": total, "confirmed": confirmed, "completed": completed, "cancelled": cancelled}


def get_wallet_summary(db: Session, user_id: UUID) -> dict | None:
    wallet = db.query(Wallet).filter(Wallet.user_id == user_id).first()
    if not wallet:
        return None
    return {
        "available_balance": float(wallet.available_balance),
        "escrow_balance": float(wallet.escrow_balance),
        "currency": wallet.currency,
    }


def get_provider_item_count(db: Session, user_id: UUID) -> int:
    return db.query(CatalogItem).filter(CatalogItem.provider_id == user_id).count()


def get_unread_notification_count(db: Session, user_id: UUID) -> int:
    return db.query(Notification).filter(
        Notification.user_id == user_id,
        Notification.is_read == False,
    ).count()
