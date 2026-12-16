from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.repositories import notification_repo
from app.schemas.notification import (
    DeviceTokenRegister,
    NotificationResponse, NotificationListResponse,
    PreferenceUpdate, PreferenceResponse,
)

router = APIRouter(tags=["Notifications"])


# ── Device Tokens ─────────────────────────────────────────────────────────────
@router.post("/devices/register", status_code=201)
def register_device(
    payload: DeviceTokenRegister,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notification_repo.register_device_token(db, current_user.id, payload.token)
    return {"message": "Device registered"}


# ── Notifications Feed ────────────────────────────────────────────────────────
@router.get("/notifications", response_model=NotificationListResponse)
def get_notifications(
    page: int = Query(1, ge=1),
    page_size: int = Query(30, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows, total, unread = notification_repo.get_notifications(db, current_user.id, page, page_size)
    return NotificationListResponse(
        items=[NotificationResponse.model_validate(r) for r in rows],
        total=total,
        unread_count=unread,
    )


@router.post("/notifications/read-all", status_code=204)
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notification_repo.mark_all_read(db, current_user.id)


# ── Preferences ───────────────────────────────────────────────────────────────
@router.get("/notifications/preferences", response_model=PreferenceResponse)
def get_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    pref = notification_repo.get_or_create_preferences(db, current_user.id)
    return pref


@router.patch("/notifications/preferences", response_model=PreferenceResponse)
def update_preferences(
    payload: PreferenceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = payload.model_dump(exclude_none=True)
    pref = notification_repo.update_preferences(db, current_user.id, data)
    return pref
