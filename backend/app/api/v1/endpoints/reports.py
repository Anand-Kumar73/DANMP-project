from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, cast, Date
from typing import Optional
from datetime import date
import csv
import io
import enum

from app.api.deps import get_db, get_current_user, require_moderator_or_admin
from app.models.user import User, UserRole
from app.models.booking import Booking, BookingStatus
from app.models.catalog import CatalogItem
from app.models.wallet import LedgerEntry, EntryType
from app.schemas.reports import ReportStatusFilter, BookingReportRow, RevenueReportRow

router = APIRouter(prefix="/reports", tags=["Reports"])


class SortField(str, enum.Enum):
    created_at = "created_at"
    total_amount = "total_amount"
    slot_start = "slot_start"


def _scope_bookings(db: Session, user: User, status_filter: Optional[str], date_from: Optional[date], date_to: Optional[date]):
    """Returns a scoped query — admins see all, providers see own, users see own."""
    q = db.query(
        Booking.id,
        Booking.status,
        Booking.total_amount,
        Booking.slot_start,
        Booking.slot_end,
        Booking.created_at,
        CatalogItem.title.label("item_title"),
    ).join(CatalogItem, CatalogItem.id == Booking.catalog_item_id)

    if user.role == UserRole.PROVIDER:
        q = q.filter(Booking.provider_id == user.id)
    elif user.role not in (UserRole.SUPER_ADMIN, UserRole.MODERATOR):
        q = q.filter(Booking.user_id == user.id)

    if status_filter and status_filter != "ALL":
        q = q.filter(Booking.status == status_filter)
    if date_from:
        q = q.filter(cast(Booking.created_at, Date) >= date_from)
    if date_to:
        q = q.filter(cast(Booking.created_at, Date) <= date_to)

    return q


@router.get("/bookings")
def bookings_report(
    status: ReportStatusFilter = Query(ReportStatusFilter.ALL),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    sort_by: SortField = Query(SortField.created_at),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = _scope_bookings(db, current_user, status.value, date_from, date_to)
    total = q.count()
    sort_col = getattr(Booking, sort_by.value, Booking.created_at)
    rows = q.order_by(sort_col.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {
        "total": total,
        "page": page,
        "items": [
            {
                "booking_id": str(r.id),
                "item_title": r.item_title,
                "status": r.status.value if hasattr(r.status, "value") else r.status,
                "total_amount": float(r.total_amount),
                "slot_start": r.slot_start.isoformat(),
                "slot_end": r.slot_end.isoformat(),
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.get("/revenue")
def revenue_report(
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_moderator_or_admin),
):
    """Monthly revenue aggregation — admins/moderators only."""
    q = (
        db.query(
            func.to_char(Booking.created_at, "YYYY-MM").label("period"),
            func.sum(Booking.total_amount).label("total_revenue"),
            func.count(Booking.id).label("total_bookings"),
            func.avg(Booking.total_amount).label("avg_booking_value"),
        )
        .filter(Booking.status == BookingStatus.COMPLETED)
    )
    if date_from:
        q = q.filter(cast(Booking.created_at, Date) >= date_from)
    if date_to:
        q = q.filter(cast(Booking.created_at, Date) <= date_to)

    rows = q.group_by("period").order_by("period").all()
    return [
        RevenueReportRow(
            period=r.period,
            total_revenue=float(r.total_revenue or 0),
            total_bookings=r.total_bookings,
            avg_booking_value=float(r.avg_booking_value or 0),
        )
        for r in rows
    ]


@router.get("/bookings/export-csv")
def export_bookings_csv(
    status: ReportStatusFilter = Query(ReportStatusFilter.ALL),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Streams a CSV export incrementally using FastAPI StreamingResponse.
    Minimal memory overhead — yields rows without loading all into memory.
    """
    q = _scope_bookings(db, current_user, status.value, date_from, date_to)

    def generate():
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["booking_id", "item_title", "status", "total_amount", "slot_start", "slot_end", "created_at"])
        yield output.getvalue()
        output.truncate(0)
        output.seek(0)

        for row in q.yield_per(100):   # stream 100 rows at a time
            writer.writerow([
                str(row.id), row.item_title,
                row.status.value if hasattr(row.status, "value") else row.status,
                float(row.total_amount),
                row.slot_start.isoformat(), row.slot_end.isoformat(), row.created_at.isoformat(),
            ])
            yield output.getvalue()
            output.truncate(0)
            output.seek(0)

    return StreamingResponse(
        generate(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=bookings_report.csv"},
    )


@router.get("/sla-audit")
def sla_audit(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_moderator_or_admin),
):
    """FULL OUTER JOIN equivalent — audits bookings vs settled ledger entries."""
    rows = (
        db.query(
            Booking.id,
            Booking.status,
            Booking.created_at,
            Booking.total_amount,
            LedgerEntry.created_at.label("settled_at"),
        )
        .outerjoin(
            LedgerEntry,
            (LedgerEntry.booking_id == Booking.id) & (LedgerEntry.entry_type == EntryType.PAYOUT)
        )
        .order_by(Booking.created_at.desc())
        .limit(500)
        .all()
    )
    return [
        {
            "booking_id": str(r.id),
            "status": r.status.value if hasattr(r.status, "value") else r.status,
            "created_at": r.created_at.isoformat(),
            "total_amount": float(r.total_amount),
            "settled_at": r.settled_at.isoformat() if r.settled_at else None,
        }
        for r in rows
    ]
