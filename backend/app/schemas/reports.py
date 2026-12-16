from pydantic import BaseModel
from typing import Optional
from datetime import date
import enum


class ReportStatusFilter(str, enum.Enum):
    ALL = "ALL"
    CONFIRMED = "CONFIRMED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    DISPUTED = "DISPUTED"


class BookingReportRow(BaseModel):
    booking_id: str
    user_name: str
    provider_name: str
    item_title: str
    status: str
    total_amount: float
    slot_start: str
    slot_end: str
    created_at: str


class RevenueReportRow(BaseModel):
    period: str
    total_revenue: float
    total_bookings: int
    avg_booking_value: float


class SlaAuditRow(BaseModel):
    booking_id: str
    status: str
    created_at: str
    confirmed_at: Optional[str] = None
    completed_at: Optional[str] = None
    response_time_hours: Optional[float] = None
