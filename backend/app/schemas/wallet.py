from pydantic import BaseModel, field_validator
from typing import Optional
from uuid import UUID
from decimal import Decimal
from datetime import datetime
import enum


class EntryTypeEnum(str, enum.Enum):
    TOPUP = "TOPUP"
    HOLD = "HOLD"
    RELEASE = "RELEASE"
    PAYOUT = "PAYOUT"
    REFUND = "REFUND"


class TopupRequest(BaseModel):
    amount: Decimal
    reference_id: Optional[str] = None

    @field_validator("amount")
    @classmethod
    def amount_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("Top-up amount must be greater than 0")
        return v


class PayoutRequest(BaseModel):
    amount: Decimal
    reference_id: Optional[str] = None

    @field_validator("amount")
    @classmethod
    def amount_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("Payout amount must be greater than 0")
        return v


class WalletResponse(BaseModel):
    id: UUID
    user_id: UUID
    available_balance: Decimal
    escrow_balance: Decimal
    currency: str

    model_config = {"from_attributes": True}


class LedgerEntryResponse(BaseModel):
    id: UUID
    wallet_id: UUID
    booking_id: Optional[UUID] = None
    entry_type: str
    amount: Decimal
    reference_id: Optional[str] = None
    description: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TransactionListResponse(BaseModel):
    items: list[LedgerEntryResponse]
    total: int
