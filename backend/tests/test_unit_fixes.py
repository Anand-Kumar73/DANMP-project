"""
Isolated unit tests verifying bug fixes without requiring an external DB connection.
"""
import io
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints.chat import ConnectionManager
from app.api.v1.endpoints.media import _validate_file_signature
from app.models.booking import BookingStatus
from app.models.media import FileCategory
from app.models.user import UserRole
from app.schemas.booking import BookingCreate
from app.services import booking_service


def _run_coro(coro):
    """Drive an async coroutine without creating a Windows IOCP/socketpair loop."""
    try:
        while True:
            coro.send(None)
    except StopIteration as stop:
        return stop.value


# ── Media Vault signature & upload tests ─────────────────────────────────────
def test_validate_signature_blocks_exe_as_pdf():
    with pytest.raises(HTTPException) as exc:
        _validate_file_signature(b"MZ\x90\x00\x03\x00", "application/pdf")
    assert exc.value.status_code == 422


def test_validate_signature_blocks_elf_as_png():
    with pytest.raises(HTTPException) as exc:
        _validate_file_signature(b"\x7fELF\x02\x01\x01", "image/png")
    assert exc.value.status_code == 422


def test_validate_signature_allows_valid_headers():
    _validate_file_signature(b"%PDF-1.4\n...", "application/pdf")
    _validate_file_signature(b"\x89PNG\r\n\x1a\nrest", "image/png")
    _validate_file_signature(b"\xff\xd8\xff\xe0rest", "image/jpeg")
    _validate_file_signature(b"RIFF\x00\x00\x00\x00WEBP", "image/webp")
    _validate_file_signature(b"col1,col2\n1,2\n", "text/csv")


def test_media_upload_calls_storage_helper_not_itself(monkeypatch):
    from app.api.v1.endpoints import media as media_ep

    stored = {}

    def fake_storage_upload(storage_key, content, content_type):
        stored["key"] = storage_key
        stored["content"] = content
        stored["content_type"] = content_type
        return True

    user_id = uuid4()
    fake_user = SimpleNamespace(id=user_id, role=UserRole.END_USER)
    fake_db = MagicMock()

    monkeypatch.setattr(media_ep, "storage_upload_file", fake_storage_upload)
    monkeypatch.setattr(
        media_ep.media_repo,
        "save_file_metadata",
        lambda db, **kw: {
            "id": str(uuid4()),
            "original_filename": kw["original_filename"],
            "mime_type": kw["mime_type"],
            "file_size_bytes": kw["file_size_bytes"],
            "category": kw["category"].value,
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
    )

    async def fake_read():
        return b"%PDF-1.4 hello"

    upload = SimpleNamespace(
        filename="doc.pdf",
        content_type="application/pdf",
        read=fake_read,
    )
    res = _run_coro(
        media_ep.upload_file(
            file=upload,
            category=FileCategory.OTHER,
            db=fake_db,
            current_user=fake_user,
        )
    )
    assert res["original_filename"] == "doc.pdf"
    assert stored["content"] == b"%PDF-1.4 hello"
    assert stored["content_type"] == "application/pdf"


# ── Booking state machine & atomicity tests ──────────────────────────────────
def test_booking_valid_transitions_allow_confirm_to_complete_and_in_progress():
    assert BookingStatus.COMPLETED in booking_service.VALID_TRANSITIONS[BookingStatus.CONFIRMED]
    assert BookingStatus.IN_PROGRESS in booking_service.VALID_TRANSITIONS[BookingStatus.CONFIRMED]
    assert BookingStatus.COMPLETED in booking_service.VALID_TRANSITIONS[BookingStatus.IN_PROGRESS]


def test_booking_create_rolls_back_if_hold_funds_fails(monkeypatch):
    user_id = uuid4()
    provider_id = uuid4()
    item_id = uuid4()
    fake_item = SimpleNamespace(id=item_id, provider_id=provider_id, unit_price=Decimal("500.00"))
    fake_wallet = SimpleNamespace(available_balance=Decimal("1000.00"))

    db = MagicMock()
    db.query.return_value.filter.return_value.first.return_value = fake_item

    monkeypatch.setattr(booking_service.booking_repo, "get_booking_by_idempotency_key", lambda *_: None)
    monkeypatch.setattr(booking_service.booking_repo, "check_slot_overlap", lambda *_: False)
    monkeypatch.setattr(booking_service.wallet_repo, "get_or_create_wallet", lambda *_: fake_wallet)

    captured_commit_flags = []

    def fake_create_booking(session, data, commit=True):
        captured_commit_flags.append(commit)
        return SimpleNamespace(id=uuid4(), **data)

    monkeypatch.setattr(booking_service.booking_repo, "create_booking", fake_create_booking)

    def fail_hold(*_args, **_kwargs):
        raise RuntimeError("DB failure during escrow hold")

    monkeypatch.setattr(booking_service.wallet_repo, "hold_funds", fail_hold)

    now = datetime.now(timezone.utc)
    payload = BookingCreate(
        catalog_item_id=item_id,
        slot_start=now + timedelta(days=1),
        slot_end=now + timedelta(days=1, hours=1),
    )

    with pytest.raises(RuntimeError):
        booking_service.create_booking(db, user_id, payload)

    assert captured_commit_flags == [False]
    db.commit.assert_not_called()
    db.rollback.assert_called_once()


def test_booking_complete_rolls_back_on_settlement_error(monkeypatch):
    booking_id = uuid4()
    provider_id = uuid4()
    user_id = uuid4()
    fake_booking = SimpleNamespace(
        id=booking_id,
        user_id=user_id,
        provider_id=provider_id,
        status=BookingStatus.CONFIRMED,
        total_amount=Decimal("250.00"),
    )
    db = MagicMock()
    monkeypatch.setattr(booking_service.booking_repo, "get_booking_by_id", lambda *_: fake_booking)
    monkeypatch.setattr(
        booking_service.wallet_repo,
        "settle_booking",
        lambda *_: (_ for _ in ()).throw(RuntimeError("Settlement error")),
    )

    with pytest.raises(RuntimeError):
        booking_service.complete_booking(db, booking_id, provider_id)

    db.commit.assert_not_called()
    db.rollback.assert_called_once()


# ── Chat ConnectionManager broadcast tests ───────────────────────────────────
def test_chat_connection_manager_broadcasts_to_all_members():
    async def run():
        mgr = ConnectionManager()
        ws1 = MagicMock()
        ws2 = MagicMock()

        async def accept():
            return None

        sent1, sent2 = [], []

        async def send1(msg):
            sent1.append(msg)

        async def send2(msg):
            sent2.append(msg)

        ws1.accept = accept
        ws2.accept = accept
        ws1.send_text = send1
        ws2.send_text = send2

        # Direct room registration without spawning Redis background task
        mgr._rooms["room-1"] = {ws1: "user-1", ws2: "user-2"}
        assert mgr.get_online_user_ids("room-1") == {"user-1", "user-2"}

        await mgr.broadcast("room-1", {"content": "hello"})
        assert len(sent1) == 1
        assert len(sent2) == 1
        assert "hello" in sent1[0]
        assert "hello" in sent2[0]

    _run_coro(run())
