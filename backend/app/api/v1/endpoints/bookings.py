from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from typing import Optional
from uuid import UUID

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.repositories import booking_repo
from app.services import booking_service
from app.schemas.booking import BookingCreate, BookingResponse, BookingListResponse

router = APIRouter(prefix="/bookings", tags=["Bookings"])


@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Atomically creates booking + holds escrow.
    Uses SELECT FOR UPDATE to prevent concurrent double-booking.
    Idempotency key prevents duplicate submissions.
    """
    booking = booking_service.create_booking(db, current_user.id, payload)
    return _to_response(booking)


@router.get("/me", response_model=BookingListResponse)
def list_my_bookings(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows, total = booking_repo.get_bookings_for_user(
        db, current_user.id, current_user.role.value,
        page=page, page_size=page_size, status=status_filter,
    )
    return BookingListResponse(items=[_to_response(r) for r in rows], total=total)


@router.patch("/{booking_id}/confirm", response_model=BookingResponse)
def confirm_booking(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = booking_service.confirm_booking(db, booking_id, current_user.id)
    return _to_response(booking)


@router.patch("/{booking_id}/start", response_model=BookingResponse)
def start_booking(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Transitions a confirmed booking to IN_PROGRESS."""
    booking = booking_service.start_booking(db, booking_id, current_user.id)
    return _to_response(booking)


@router.patch("/{booking_id}/complete", response_model=BookingResponse)
def complete_booking(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Completes booking + settles escrow to provider wallet atomically."""
    booking = booking_service.complete_booking(db, booking_id, current_user.id)
    return _to_response(booking)


@router.post("/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Cancels booking + refunds escrow back to user wallet."""
    booking = booking_service.cancel_booking(db, booking_id, current_user.id)
    return _to_response(booking)


def _to_response(b) -> BookingResponse:
    return BookingResponse(
        id=b.id,
        user_id=b.user_id,
        provider_id=b.provider_id,
        catalog_item_id=b.catalog_item_id,
        status=b.status.value if hasattr(b.status, "value") else b.status,
        slot_start=b.slot_start,
        slot_end=b.slot_end,
        total_amount=b.total_amount,
        notes=b.notes,
        idempotency_key=b.idempotency_key,
        created_at=b.created_at,
        item_title=getattr(b, "item_title", None),
        provider_name=getattr(b, "provider_name", None),
        user_name=getattr(b, "user_name", None),
    )
