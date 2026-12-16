from pydantic import BaseModel
from typing import Optional


class BookingSummary(BaseModel):
    total: int
    confirmed: int
    completed: int
    cancelled: int


class WalletSummary(BaseModel):
    available_balance: float
    escrow_balance: float
    currency: str


class DashboardResponse(BaseModel):
    user_name: str
    role: str
    bookings: BookingSummary
    wallet: Optional[WalletSummary] = None
    total_catalog_items: Optional[int] = None   # providers only
    unread_notifications: int
