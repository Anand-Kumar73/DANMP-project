from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.repositories import wallet_repo
from app.services import wallet_service
from app.schemas.wallet import (
    TopupRequest, PayoutRequest,
    WalletResponse, LedgerEntryResponse, TransactionListResponse,
)

router = APIRouter(prefix="/wallet", tags=["Wallet"])


@router.get("/me", response_model=WalletResponse)
def get_wallet(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    wallet = wallet_repo.get_or_create_wallet(db, current_user.id)
    return wallet


@router.post("/topup", response_model=LedgerEntryResponse, status_code=201)
def topup(
    payload: TopupRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = wallet_service.topup(db, current_user.id, payload.amount, payload.reference_id)
    return entry


@router.post("/payout", response_model=LedgerEntryResponse, status_code=201)
def request_payout(
    payload: PayoutRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = wallet_service.request_payout(db, current_user.id, payload.amount, payload.reference_id)
    return entry


@router.get("/transactions", response_model=TransactionListResponse)
def get_transactions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows, total = wallet_repo.get_ledger_entries(db, current_user.id, page=page, page_size=page_size)
    return TransactionListResponse(items=rows, total=total)
