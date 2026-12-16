from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Enum as SAEnum, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum

from app.infrastructure.database import Base


class EntryType(str, enum.Enum):
    TOPUP = "TOPUP"
    HOLD = "HOLD"
    RELEASE = "RELEASE"
    PAYOUT = "PAYOUT"
    REFUND = "REFUND"


class Wallet(Base):
    __tablename__ = "wallets"
    __table_args__ = (
        CheckConstraint("available_balance >= 0", name="ck_wallet_available_balance_non_negative"),
        CheckConstraint("escrow_balance >= 0", name="ck_wallet_escrow_balance_non_negative"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    available_balance = Column(Numeric(14, 2), nullable=False, default=0.00)
    escrow_balance = Column(Numeric(14, 2), nullable=False, default=0.00)
    currency = Column(String(3), nullable=False, default="INR")
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="wallet")
    ledger_entries = relationship("LedgerEntry", back_populates="wallet", cascade="all, delete-orphan")


class LedgerEntry(Base):
    __tablename__ = "ledger_entries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    wallet_id = Column(UUID(as_uuid=True), ForeignKey("wallets.id", ondelete="CASCADE"), nullable=False)
    booking_id = Column(UUID(as_uuid=True), ForeignKey("bookings.id", ondelete="SET NULL"), nullable=True)
    entry_type = Column(SAEnum(EntryType), nullable=False)
    amount = Column(Numeric(14, 2), nullable=False)
    reference_id = Column(String(255), nullable=True)
    description = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    wallet = relationship("Wallet", back_populates="ledger_entries")
    booking = relationship("Booking", back_populates="ledger_entries")
