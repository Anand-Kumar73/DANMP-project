from pydantic import BaseModel, field_validator, model_validator
from typing import Optional
from uuid import UUID
from decimal import Decimal
from datetime import datetime
import enum


class BookingStatusEnum(str, enum.Enum):
    REQUESTED = "REQUESTED"
    CONFIRMED = "CONFIRMED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    DISPUTED = "DISPUTED"


class BookingCreate(BaseModel):
    catalog_item_id: UUID
    slot_start: datetime
    slot_end: datetime
    notes: Optional[str] = None
    idempotency_key: Optional[str] = None

    @model_validator(mode="after")
    def slot_end_after_start(self) -> "BookingCreate":
        if self.slot_end <= self.slot_start:
            raise ValueError("slot_end must be after slot_start")
        return self


class BookingResponse(BaseModel):
    id: UUID
    user_id: UUID
    provider_id: UUID
    catalog_item_id: UUID
    status: str
    slot_start: datetime
    slot_end: datetime
    total_amount: Decimal
    notes: Optional[str] = None
    idempotency_key: Optional[str] = None
    created_at: datetime
    # Joined fields
    item_title: Optional[str] = None
    provider_name: Optional[str] = None
    user_name: Optional[str] = None

    model_config = {"from_attributes": True}


class BookingListResponse(BaseModel):
    items: list[BookingResponse]
    total: int
