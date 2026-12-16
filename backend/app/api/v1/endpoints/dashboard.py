from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.repositories import dashboard_repo
from app.schemas.dashboard import DashboardResponse, BookingSummary, WalletSummary

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/me", response_model=DashboardResponse)
def get_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Role-aware dashboard KPIs.
    Uses INNER JOIN (bookings) and direct wallet query, scoped by role.
    """
    booking_summary = dashboard_repo.get_booking_summary(db, current_user.id, current_user.role.value)
    wallet_data = dashboard_repo.get_wallet_summary(db, current_user.id)
    unread = dashboard_repo.get_unread_notification_count(db, current_user.id)

    total_items = None
    if current_user.role.value in ("PROVIDER", "SUPER_ADMIN"):
        total_items = dashboard_repo.get_provider_item_count(db, current_user.id)

    return DashboardResponse(
        user_name=current_user.name,
        role=current_user.role.value,
        bookings=BookingSummary(**booking_summary),
        wallet=WalletSummary(**wallet_data) if wallet_data else None,
        total_catalog_items=total_items,
        unread_notifications=unread,
    )
