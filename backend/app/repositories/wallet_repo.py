from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import Optional
from uuid import UUID
from decimal import Decimal

from app.models.wallet import Wallet, LedgerEntry, EntryType


def get_or_create_wallet(db: Session, user_id: UUID) -> Wallet:
    wallet = db.query(Wallet).filter(Wallet.user_id == user_id).first()
    if not wallet:
        wallet = Wallet(user_id=user_id)
        db.add(wallet)
        db.commit()
        db.refresh(wallet)
    return wallet


def get_wallet(db: Session, user_id: UUID) -> Wallet | None:
    return db.query(Wallet).filter(Wallet.user_id == user_id).first()


def topup_wallet(db: Session, user_id: UUID, amount: Decimal, reference_id: Optional[str]) -> LedgerEntry:
    """Add funds to available_balance and write a ledger entry atomically."""
    wallet = get_or_create_wallet(db, user_id)
    wallet.available_balance += amount
    entry = LedgerEntry(
        wallet_id=wallet.id,
        entry_type=EntryType.TOPUP,
        amount=amount,
        reference_id=reference_id,
        description=f"Top-up of {amount} {wallet.currency}",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def hold_funds(db: Session, user_id: UUID, booking_id: UUID, amount: Decimal) -> LedgerEntry:
    """
    Move funds from available_balance → escrow_balance.
    CHECK constraint on wallets prevents negative balance — rolls back if insufficient.
    """
    wallet = get_or_create_wallet(db, user_id)
    wallet.available_balance -= amount
    wallet.escrow_balance += amount
    entry = LedgerEntry(
        wallet_id=wallet.id,
        booking_id=booking_id,
        entry_type=EntryType.HOLD,
        amount=amount,
        description=f"Escrow hold for booking {booking_id}",
    )
    db.add(entry)
    # Flush so CHECK constraint fires before commit
    db.flush()
    return entry


def settle_booking(db: Session, booking_id: UUID, user_id: UUID, provider_id: UUID, amount: Decimal) -> None:
    """
    Release escrow from buyer wallet and credit provider wallet.
    Both writes happen in a single transaction — rolls back atomically on failure.
    """
    buyer_wallet = get_wallet(db, user_id)
    provider_wallet = get_or_create_wallet(db, provider_id)

    # Release escrow from buyer
    buyer_wallet.escrow_balance -= amount
    buyer_entry = LedgerEntry(
        wallet_id=buyer_wallet.id,
        booking_id=booking_id,
        entry_type=EntryType.RELEASE,
        amount=amount,
        description=f"Escrow released for booking {booking_id}",
    )
    db.add(buyer_entry)

    # Credit provider
    provider_wallet.available_balance += amount
    provider_entry = LedgerEntry(
        wallet_id=provider_wallet.id,
        booking_id=booking_id,
        entry_type=EntryType.PAYOUT,
        amount=amount,
        description=f"Payment received for booking {booking_id}",
    )
    db.add(provider_entry)
    db.flush()   # let CHECK constraints validate before final commit


def get_ledger_entries(
    db: Session,
    user_id: UUID,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[LedgerEntry], int]:
    wallet = get_wallet(db, user_id)
    if not wallet:
        return [], 0
    query = (
        db.query(LedgerEntry)
        .filter(LedgerEntry.wallet_id == wallet.id)
        .order_by(LedgerEntry.created_at.desc())
    )
    total = query.count()
    rows = query.offset((page - 1) * page_size).limit(page_size).all()
    return rows, total
