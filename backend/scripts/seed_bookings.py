import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.infrastructure.database import SessionLocal
from app.models.user import User
from app.models.catalog import CatalogItem
from app.models.booking import Booking, BookingStatus
from app.models.wallet import Wallet, LedgerEntry, EntryType
from decimal import Decimal
from datetime import datetime, timedelta, timezone

db = SessionLocal()
now = datetime.now(timezone.utc)

def get_user(email):
    return db.query(User).filter(User.email == email).first()

def get_item(title_part):
    return db.query(CatalogItem).filter(CatalogItem.title.ilike(f"%{title_part}%")).first()

def get_wallet(user):
    return db.query(Wallet).filter(Wallet.user_id == user.id).first()

user1  = get_user("aarav@danmp.com")
user2  = get_user("meera@danmp.com")
user3  = get_user("rohit@danmp.com")
user4  = get_user("ananya@danmp.com")
prov1  = get_user("arjun@danmp.com")
prov2  = get_user("sneha@danmp.com")
prov3  = get_user("vikram@danmp.com")

item1  = get_item("Full Stack")
item2  = get_item("Python & Data")
item3  = get_item("Technical Interview")
item4  = get_item("UI/UX Portfolio")
item5  = get_item("Figma Proto")
item6  = get_item("Personal Branding")
item7  = get_item("Personal Finance")
item8  = get_item("Startup Funding")
item9  = get_item("Research Paper")
item10 = get_item("MBA Application")

bookings_data = [
    (user1, prov1, item1, BookingStatus.COMPLETED,  10),
    (user1, prov1, item2, BookingStatus.COMPLETED,   7),
    (user1, prov2, item4, BookingStatus.CONFIRMED,   2),
    (user2, prov2, item5, BookingStatus.COMPLETED,  15),
    (user2, prov2, item6, BookingStatus.COMPLETED,   5),
    (user2, prov3, item7, BookingStatus.REQUESTED,   1),
    (user3, prov3, item7, BookingStatus.COMPLETED,  20),
    (user3, prov3, item8, BookingStatus.COMPLETED,  12),
    (user3, prov1, item3, BookingStatus.CONFIRMED,   3),
    (user4, prov1, item9, BookingStatus.COMPLETED,   8),
    (user4, prov2, item4, BookingStatus.CANCELLED,  14),
    (user4, prov3, item10,BookingStatus.REQUESTED,   0),
]

created = 0
for (user, provider, item, status, days_ago) in bookings_data:
    if not item:
        print(f"  Item not found, skipping")
        continue

    idem_key = f"seed-{user.id}-{item.id}-{days_ago}"
    existing = db.query(Booking).filter(Booking.idempotency_key == idem_key).first()
    if existing:
        print(f"  Skip: {item.title[:35]}")
        continue

    slot_start = now - timedelta(days=days_ago, hours=2)
    slot_end   = slot_start + timedelta(hours=1)
    amount     = item.unit_price

    b = Booking(
        user_id=user.id, provider_id=provider.id,
        catalog_item_id=item.id, status=status,
        slot_start=slot_start, slot_end=slot_end,
        total_amount=amount, idempotency_key=idem_key,
    )
    db.add(b)
    db.flush()

    uw = get_wallet(user)
    pw = get_wallet(provider)

    if status == BookingStatus.COMPLETED:
        uw.available_balance -= amount
        db.add(LedgerEntry(wallet_id=uw.id, booking_id=b.id,
            entry_type=EntryType.PAYOUT, amount=amount,
            description=f"Payment: {item.title[:40]}"))
        pw.available_balance += amount
        db.add(LedgerEntry(wallet_id=pw.id, booking_id=b.id,
            entry_type=EntryType.PAYOUT, amount=amount,
            description=f"Received: {item.title[:40]}"))

    elif status in (BookingStatus.CONFIRMED, BookingStatus.REQUESTED):
        uw.available_balance -= amount
        uw.escrow_balance    += amount
        db.add(LedgerEntry(wallet_id=uw.id, booking_id=b.id,
            entry_type=EntryType.HOLD, amount=amount,
            description=f"Escrow: {item.title[:40]}"))

    elif status == BookingStatus.CANCELLED:
        db.add(LedgerEntry(wallet_id=uw.id, booking_id=b.id,
            entry_type=EntryType.REFUND, amount=amount,
            description=f"Refund: {item.title[:40]}"))

    db.flush()
    created += 1
    print(f"  Created: {user.name[:12]} -> {item.title[:35]} [{status.value}]")

db.commit()
print(f"\nTotal bookings in DB: {db.query(Booking).count()}")
print(f"Created this run: {created}")
db.close()
print("Done!")
