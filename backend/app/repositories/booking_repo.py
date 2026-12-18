from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from typing import Optional
from uuid import UUID
from datetime import datetime

from app.models.booking import Booking, BookingStatus
from app.models.catalog import CatalogItem
from app.models.user import User


def check_slot_overlap(
    db: Session,
    catalog_item_id: UUID,
    slot_start: datetime,
    slot_end: datetime,
    exclude_booking_id: Optional[UUID] = None,
) -> bool:
    """
    Returns True if any active booking (REQUESTED/CONFIRMED/IN_PROGRESS) overlaps the requested slot.
    Uses SELECT FOR UPDATE to prevent concurrent double-booking.
    """
    query = db.query(Booking).filter(
        Booking.catalog_item_id == catalog_item_id,
        Booking.status.in_([
            BookingStatus.REQUESTED,
            BookingStatus.CONFIRMED,
            BookingStatus.IN_PROGRESS,
        ]),
        or_(
            and_(Booking.slot_start < slot_end, Booking.slot_end > slot_start),
        ),
    )
    if exclude_booking_id:
        query = query.filter(Booking.id != exclude_booking_id)

    # Row-level lock — blocks concurrent transactions on same slot
    return query.with_for_update().first() is not None


def get_booking_by_idempotency_key(db: Session, key: str) -> Booking | None:
    return db.query(Booking).filter(Booking.idempotency_key == key).first()


def create_booking(db: Session, data: dict, commit: bool = True) -> Booking:
    booking = Booking(**data)
    db.add(booking)
    if commit:
        db.commit()
        db.refresh(booking)
    else:
        db.flush()
    return booking


def get_bookings_for_user(
    db: Session,
    user_id: UUID,
    role: str,
    page: int = 1,
    page_size: int = 20,
    status: Optional[str] = None,
) -> tuple[list, int]:
    """
    INNER JOIN bookings with catalog_items and users.
    Scoped by role.
    """
    query = (
        db.query(
            Booking.id,
            Booking.user_id,
            Booking.provider_id,
            Booking.catalog_item_id,
            Booking.status,
            Booking.slot_start,
            Booking.slot_end,
            Booking.total_amount,
            Booking.notes,
            Booking.idempotency_key,
            Booking.created_at,
            CatalogItem.title.label("item_title"),
            User.name.label("provider_name"),
        )
        .join(CatalogItem, CatalogItem.id == Booking.catalog_item_id)
        .join(User, User.id == Booking.provider_id)
    )

    if role == "PROVIDER":
        query = query.filter(Booking.provider_id == user_id)
    elif role not in ("SUPER_ADMIN", "MODERATOR"):
        query = query.filter(Booking.user_id == user_id)

    if status:
        query = query.filter(Booking.status == status)

    total = query.count()
    rows = query.order_by(Booking.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return rows, total


def get_booking_by_id(db: Session, booking_id: UUID) -> Booking | None:
    return db.query(Booking).filter(Booking.id == booking_id).first()


def update_booking_status(
    db: Session, booking: Booking, new_status: BookingStatus, commit: bool = True
) -> Booking:
    booking.status = new_status
    if commit:
        db.commit()
        db.refresh(booking)
    else:
        db.flush()
    return booking
