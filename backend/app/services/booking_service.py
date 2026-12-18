"""
Booking Service — orchestrates domain state machine + wallet escrow.
All multi-step operations commit or rollback as one atomic transaction.
"""
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from decimal import Decimal

from app.models.booking import BookingStatus
from app.models.catalog import CatalogItem
from app.models.notification import NotificationType
from app.repositories import booking_repo, wallet_repo
from app.schemas.booking import BookingCreate


# Valid state transitions (Domain State Machine)
VALID_TRANSITIONS: dict[BookingStatus, list[BookingStatus]] = {
    BookingStatus.REQUESTED:    [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
    BookingStatus.CONFIRMED:    [BookingStatus.IN_PROGRESS, BookingStatus.COMPLETED, BookingStatus.CANCELLED],
    BookingStatus.IN_PROGRESS:  [BookingStatus.COMPLETED, BookingStatus.DISPUTED, BookingStatus.CANCELLED],
    BookingStatus.COMPLETED:    [],
    BookingStatus.CANCELLED:    [],
    BookingStatus.DISPUTED:     [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
}


def _assert_transition(current: BookingStatus, target: BookingStatus) -> None:
    if target not in VALID_TRANSITIONS.get(current, []):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Cannot transition booking from {current.value} to {target.value}",
        )


def create_booking(db: Session, user_id: UUID, payload: BookingCreate):
    # Idempotency check — return existing booking without creating duplicate
    if payload.idempotency_key:
        existing = booking_repo.get_booking_by_idempotency_key(db, payload.idempotency_key)
        if existing:
            return existing

    # Fetch catalog item
    item = db.query(CatalogItem).filter(CatalogItem.id == payload.catalog_item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Catalog item not found")
    if str(item.provider_id) == str(user_id):
        raise HTTPException(status_code=400, detail="Cannot book your own service")

    # Check slot overlap with row-level lock (SELECT FOR UPDATE)
    if booking_repo.check_slot_overlap(db, payload.catalog_item_id, payload.slot_start, payload.slot_end):
        raise HTTPException(status_code=409, detail="This time slot is already booked")

    total_amount = Decimal(str(item.unit_price))

    # Check wallet balance
    wallet = wallet_repo.get_or_create_wallet(db, user_id)
    if wallet.available_balance < total_amount:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Insufficient wallet balance",
        )

    # Create booking + hold escrow atomically in a single transaction
    booking_data = {
        "user_id": user_id,
        "provider_id": item.provider_id,
        "catalog_item_id": payload.catalog_item_id,
        "status": BookingStatus.REQUESTED,
        "slot_start": payload.slot_start,
        "slot_end": payload.slot_end,
        "total_amount": total_amount,
        "notes": payload.notes,
        "idempotency_key": payload.idempotency_key,
    }
    try:
        booking = booking_repo.create_booking(db, booking_data, commit=False)
        wallet_repo.hold_funds(db, user_id, booking.id, total_amount)
        db.commit()
        db.refresh(booking)
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise
    return booking


def confirm_booking(db: Session, booking_id: UUID, provider_id: UUID):
    booking = booking_repo.get_booking_by_id(db, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if str(booking.provider_id) != str(provider_id):
        raise HTTPException(status_code=403, detail="Not your booking to confirm")
    _assert_transition(booking.status, BookingStatus.CONFIRMED)
    result = booking_repo.update_booking_status(db, booking, BookingStatus.CONFIRMED)

    # Notify user
    from app.services.notification_service import notify
    notify(db, booking.user_id, NotificationType.BOOKING_CONFIRMED,
           "Booking Confirmed!", "Your booking has been confirmed.", "/bookings")
    return result


def start_booking(db: Session, booking_id: UUID, provider_id: UUID):
    booking = booking_repo.get_booking_by_id(db, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if str(booking.provider_id) != str(provider_id):
        raise HTTPException(status_code=403, detail="Not your booking to start")
    _assert_transition(booking.status, BookingStatus.IN_PROGRESS)
    return booking_repo.update_booking_status(db, booking, BookingStatus.IN_PROGRESS)


def complete_booking(db: Session, booking_id: UUID, provider_id: UUID):
    booking = booking_repo.get_booking_by_id(db, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if str(booking.provider_id) != str(provider_id):
        raise HTTPException(status_code=403, detail="Not your booking to complete")

    _assert_transition(booking.status, BookingStatus.COMPLETED)

    # Settle escrow + update status atomically in one transaction
    try:
        wallet_repo.settle_booking(db, booking.id, booking.user_id, booking.provider_id, booking.total_amount)
        result = booking_repo.update_booking_status(db, booking, BookingStatus.COMPLETED, commit=False)
        db.commit()
        db.refresh(result)
    except Exception:
        db.rollback()
        raise

    # Notify both parties
    from app.services.notification_service import notify
    notify(db, booking.user_id, NotificationType.PAYMENT_SETTLED,
           "Payment Settled", f"Rs. {booking.total_amount} has been settled.", "/wallet")
    notify(db, booking.provider_id, NotificationType.PAYMENT_SETTLED,
           "Payment Received", f"Rs. {booking.total_amount} received for completed session.", "/wallet")
    return result


def cancel_booking(db: Session, booking_id: UUID, requesting_user_id: UUID):
    booking = booking_repo.get_booking_by_id(db, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    is_owner = str(booking.user_id) == str(requesting_user_id)
    is_provider = str(booking.provider_id) == str(requesting_user_id)
    if not (is_owner or is_provider):
        raise HTTPException(status_code=403, detail="Not authorized to cancel this booking")

    _assert_transition(booking.status, BookingStatus.CANCELLED)

    try:
        # Refund escrow back to available balance if it was held
        if booking.status in (BookingStatus.REQUESTED, BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS):
            wallet = wallet_repo.get_wallet(db, booking.user_id)
            if wallet:
                wallet.escrow_balance -= booking.total_amount
                wallet.available_balance += booking.total_amount
                from app.models.wallet import LedgerEntry, EntryType
                db.add(LedgerEntry(
                    wallet_id=wallet.id,
                    booking_id=booking.id,
                    entry_type=EntryType.REFUND,
                    amount=booking.total_amount,
                    description=f"Refund for cancelled booking {booking.id}",
                ))

        result = booking_repo.update_booking_status(db, booking, BookingStatus.CANCELLED, commit=False)
        db.commit()
        db.refresh(result)
    except Exception:
        db.rollback()
        raise
    return result
