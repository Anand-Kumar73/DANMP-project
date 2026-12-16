from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from uuid import UUID
from decimal import Decimal

from app.repositories import wallet_repo


def topup(db: Session, user_id: UUID, amount: Decimal, reference_id: str | None):
    return wallet_repo.topup_wallet(db, user_id, amount, reference_id)


def request_payout(db: Session, user_id: UUID, amount: Decimal, reference_id: str | None):
    wallet = wallet_repo.get_or_create_wallet(db, user_id)
    if wallet.available_balance < amount:
        raise HTTPException(status_code=422, detail="Insufficient available balance for payout")

    wallet.available_balance -= amount
    from app.models.wallet import LedgerEntry, EntryType
    entry = LedgerEntry(
        wallet_id=wallet.id,
        entry_type=EntryType.PAYOUT,
        amount=amount,
        reference_id=reference_id,
        description=f"Payout of {amount} {wallet.currency}",
    )
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=422, detail="Payout failed — balance constraint violated")
    db.refresh(entry)
    return entry
