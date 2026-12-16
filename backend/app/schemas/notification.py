from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime


class DeviceTokenRegister(BaseModel):
    token: str


class NotificationResponse(BaseModel):
    id: UUID
    type: str
    title: str
    body: str
    route: Optional[str] = None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationListResponse(BaseModel):
    items: list[NotificationResponse]
    total: int
    unread_count: int


class PreferenceUpdate(BaseModel):
    booking_updates: Optional[bool] = None
    payment_updates: Optional[bool] = None
    new_messages: Optional[bool] = None
    system_alerts: Optional[bool] = None


class PreferenceResponse(BaseModel):
    booking_updates: bool
    payment_updates: bool
    new_messages: bool
    system_alerts: bool

    model_config = {"from_attributes": True}
