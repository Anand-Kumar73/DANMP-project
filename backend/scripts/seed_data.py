"""
Sample Data Seeder for DANMP
Run: python scripts/seed_data.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.infrastructure.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User, UserProfile, UserRole, VerificationStatus
from app.models.catalog import Category, CatalogItem, ItemStatus
from app.models.booking import Booking, BookingStatus
from app.models.wallet import Wallet, LedgerEntry, EntryType
from app.models.notification import Notification, NotificationType, NotificationPreference
from decimal import Decimal
from datetime import datetime, timedelta, timezone
import uuid

db = SessionLocal()

print("Starting seed...")

# ─────────────────────────────────────────────
# 1. USERS
# ─────────────────────────────────────────────
print("\n[1] Creating users...")

def make_user(name, email, role, dept, year, ref_id=None, status=VerificationStatus.VERIFIED):
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        print(f"    Skip (exists): {email}")
        return existing
    u = User(
        name=name, email=email,
        hashed_password=hash_password("Demo1234"),
        role=role, is_active=True, is_email_verified=True,
    )
    db.add(u)
    db.flush()
    p = UserProfile(
        user_id=u.id,
        referred_by_user_id=ref_id,
        bio=f"{name} is an alumnus from the {dept} department.",
        department=dept,
        graduation_year=year,
        verification_status=status,
        verification_tier="BASIC",
    )
    db.add(p)

    # wallet
    w = Wallet(user_id=u.id, available_balance=Decimal("0.00"), escrow_balance=Decimal("0.00"))
    db.add(w)

    # notification prefs
    db.add(NotificationPreference(user_id=u.id))
    db.flush()
    print(f"    Created: {email} ({role.value})")
    return u

admin   = make_user("Ravi Sharma",    "admin@danmp.com",    UserRole.SUPER_ADMIN, "Administration",    "2010")
mod     = make_user("Priya Mehta",    "mod@danmp.com",      UserRole.MODERATOR,   "Management",        "2015")
prov1   = make_user("Arjun Nair",     "arjun@danmp.com",    UserRole.PROVIDER,    "Computer Science",  "2018")
prov2   = make_user("Sneha Kapoor",   "sneha@danmp.com",    UserRole.PROVIDER,    "Design",            "2019")
prov3   = make_user("Vikram Singh",   "vikram@danmp.com",   UserRole.PROVIDER,    "Finance",           "2017")
user1   = make_user("Aarav Patel",    "aarav@danmp.com",    UserRole.END_USER,    "Computer Science",  "2022", ref_id=prov1.id)
user2   = make_user("Meera Joshi",    "meera@danmp.com",    UserRole.END_USER,    "Marketing",         "2023", ref_id=prov2.id)
user3   = make_user("Rohit Das",      "rohit@danmp.com",    UserRole.END_USER,    "Finance",           "2021", ref_id=prov3.id)
user4   = make_user("Ananya Reddy",   "ananya@danmp.com",   UserRole.END_USER,    "Data Science",      "2024", ref_id=prov1.id)

db.commit()

# ─────────────────────────────────────────────
# 2. CATEGORIES
# ─────────────────────────────────────────────
print("\n[2] Creating categories...")

def make_cat(name, slug, desc):
    existing = db.query(Category).filter(Category.slug == slug).first()
    if existing:
        print(f"    Skip (exists): {name}")
        return existing
    c = Category(name=name, slug=slug, description=desc)
    db.add(c)
    db.flush()
    print(f"    Created: {name}")
    return c

cat_tech    = make_cat("Technology & IT",    "technology-it",    "Software, coding, and tech mentorship")
cat_design  = make_cat("Design & Creative",  "design-creative",  "UI/UX, graphic design, branding")
cat_finance = make_cat("Finance & Business", "finance-business", "Financial planning, investment advice")
cat_career  = make_cat("Career Guidance",    "career-guidance",  "Resume review, interview prep, job search")
cat_research= make_cat("Research & Academia","research-academia","Research guidance, paper writing, PhD prep")

db.commit()

# ─────────────────────────────────────────────
# 3. CATALOG ITEMS
# ─────────────────────────────────────────────
print("\n[3] Creating catalog items...")

def make_item(provider, category, title, desc, price, duration):
    existing = db.query(CatalogItem).filter(CatalogItem.title == title).first()
    if existing:
        print(f"    Skip (exists): {title}")
        return existing
    item = CatalogItem(
        provider_id=provider.id,
        category_id=category.id,
        title=title,
        description=desc,
        unit_price=Decimal(str(price)),
        status=ItemStatus.ACTIVE,
        duration_minutes=duration,
    )
    db.add(item)
    db.flush()
    print(f"    Created: {title}")
    return item

item1 = make_item(prov1, cat_tech,    "Full Stack Web Development Mentorship",
    "1-on-1 mentorship covering React, Node.js, PostgreSQL and deployment.", 1500, 60)
item2 = make_item(prov1, cat_tech,    "Python & Data Science Bootcamp Session",
    "Hands-on session on Python, Pandas, NumPy and ML basics.", 1200, 90)
item3 = make_item(prov1, cat_career,  "Technical Interview Preparation",
    "Mock interviews + DSA practice for top tech companies.", 2000, 120)
item4 = make_item(prov2, cat_design,  "UI/UX Portfolio Review",
    "In-depth review of your design portfolio with actionable feedback.", 1800, 60)
item5 = make_item(prov2, cat_design,  "Figma Prototyping Workshop",
    "Learn advanced Figma techniques — components, auto-layout, prototyping.", 1000, 75)
item6 = make_item(prov2, cat_career,  "Personal Branding for Designers",
    "Build your LinkedIn, Behance and personal brand as a creative.", 800, 45)
item7 = make_item(prov3, cat_finance, "Personal Finance & Investment Planning",
    "Budgeting, mutual funds, SIP, tax planning for young professionals.", 2500, 60)
item8 = make_item(prov3, cat_finance, "Startup Funding & Financial Modelling",
    "Learn how to build financial models and pitch to investors.", 3000, 90)
item9 = make_item(prov1, cat_research,"Research Paper Writing Workshop",
    "From literature review to publication — step by step guidance.", 1600, 90)
item10= make_item(prov3, cat_career,  "MBA Application & Case Study Prep",
    "GMAT tips, application essays, case study practice for top B-schools.", 2200, 60)

db.commit()

# ─────────────────────────────────────────────
# 4. WALLET TOP-UPS
# ─────────────────────────────────────────────
print("\n[4] Topping up wallets...")

def topup(user, amount):
    wallet = db.query(Wallet).filter(Wallet.user_id == user.id).first()
    if not wallet:
        return
    wallet.available_balance += Decimal(str(amount))
    db.add(LedgerEntry(
        wallet_id=wallet.id,
        entry_type=EntryType.TOPUP,
        amount=Decimal(str(amount)),
        description=f"Initial wallet top-up",
    ))
    db.flush()
    print(f"    Topped up {user.name}: Rs. {amount}")

topup(user1, 10000)
topup(user2, 8000)
topup(user3, 15000)
topup(user4, 5000)
topup(prov1, 20000)
topup(prov2, 18000)
topup(prov3, 25000)

db.commit()

# ─────────────────────────────────────────────
# 5. BOOKINGS
# ─────────────────────────────────────────────
print("\n[5] Creating bookings...")

now = datetime.now(timezone.utc)

def make_booking(user, provider, item, status, days_ago, duration_hours=1):
    idem_key = f"seed-{user.id}-{item.id}-{days_ago}"
    existing = db.query(Booking).filter(Booking.idempotency_key == idem_key).first()
    if existing:
        print(f"    Skip (exists): {item.title[:30]}")
        return existing

    slot_start = now - timedelta(days=days_ago)
    slot_end   = slot_start + timedelta(hours=duration_hours)
    amount     = item.unit_price

    b = Booking(
        user_id=user.id,
        provider_id=provider.id,
        catalog_item_id=item.id,
        status=status,
        slot_start=slot_start,
        slot_end=slot_end,
        total_amount=amount,
        idempotency_key=idem_key,
    )
    db.add(b)
    db.flush()

    # wallet entries based on status
    user_wallet = db.query(Wallet).filter(Wallet.user_id == user.id).first()
    prov_wallet = db.query(Wallet).filter(Wallet.user_id == provider.id).first()

    if status == BookingStatus.COMPLETED:
        # deduct from user, credit provider
        user_wallet.available_balance -= amount
        db.add(LedgerEntry(wallet_id=user_wallet.id, booking_id=b.id,
            entry_type=EntryType.PAYOUT, amount=amount,
            description=f"Payment for {item.title[:40]}"))
        prov_wallet.available_balance += amount
        db.add(LedgerEntry(wallet_id=prov_wallet.id, booking_id=b.id,
            entry_type=EntryType.PAYOUT, amount=amount,
            description=f"Received for {item.title[:40]}"))
    elif status in (BookingStatus.CONFIRMED, BookingStatus.REQUESTED):
        # hold in escrow
        user_wallet.available_balance -= amount
        user_wallet.escrow_balance    += amount
        db.add(LedgerEntry(wallet_id=user_wallet.id, booking_id=b.id,
            entry_type=EntryType.HOLD, amount=amount,
            description=f"Escrow hold for {item.title[:40]}"))
    elif status == BookingStatus.CANCELLED:
        # refund
        db.add(LedgerEntry(wallet_id=user_wallet.id, booking_id=b.id,
            entry_type=EntryType.REFUND, amount=amount,
            description=f"Refund for cancelled booking"))

    db.flush()
    print(f"    Created: {user.name} -> {item.title[:35]} [{status.value}]")
    return b

make_booking(user1, prov1, item1, BookingStatus.COMPLETED,  10)
make_booking(user1, prov1, item2, BookingStatus.COMPLETED,   7)
make_booking(user1, prov2, item4, BookingStatus.CONFIRMED,   2)
make_booking(user2, prov2, item5, BookingStatus.COMPLETED,  15)
make_booking(user2, prov2, item6, BookingStatus.COMPLETED,   5)
make_booking(user2, prov3, item7, BookingStatus.REQUESTED,   1)
make_booking(user3, prov3, item7, BookingStatus.COMPLETED,  20)
make_booking(user3, prov3, item8, BookingStatus.COMPLETED,  12)
make_booking(user3, prov1, item3, BookingStatus.CONFIRMED,   3)
make_booking(user4, prov1, item9, BookingStatus.COMPLETED,   8)
make_booking(user4, prov2, item4, BookingStatus.CANCELLED,  14)
make_booking(user4, prov3, item10,BookingStatus.REQUESTED,   0)

db.commit()

# ─────────────────────────────────────────────
# 6. NOTIFICATIONS
# ─────────────────────────────────────────────
print("\n[6] Creating notifications...")

def make_notif(user, ntype, title, body, route):
    n = Notification(
        user_id=user.id, type=ntype,
        title=title, body=body, route=route, is_read=False,
    )
    db.add(n)

make_notif(user1, NotificationType.BOOKING_CONFIRMED,
    "Booking Confirmed!", "Your session with Arjun Nair has been confirmed.", "/bookings")
make_notif(user1, NotificationType.PAYMENT_SETTLED,
    "Payment Settled", "Rs. 1500 has been settled for Full Stack Mentorship.", "/wallet")
make_notif(user2, NotificationType.BOOKING_CONFIRMED,
    "Session Confirmed", "Figma Prototyping Workshop confirmed with Sneha Kapoor.", "/bookings")
make_notif(user3, NotificationType.PAYMENT_SETTLED,
    "Payment Received", "Rs. 2500 settled for Investment Planning session.", "/wallet")
make_notif(user4, NotificationType.SYSTEM,
    "Welcome to DANMP!", "Complete your profile to get verified and unlock more features.", "/profile/verification")
make_notif(prov1, NotificationType.BOOKING_CONFIRMED,
    "New Booking Request", "Aarav Patel has requested a session with you.", "/bookings")
make_notif(prov2, NotificationType.PAYMENT_SETTLED,
    "Payment Received", "Rs. 1800 received for UI/UX Portfolio Review.", "/wallet")

db.commit()

# ─────────────────────────────────────────────
# DONE
# ─────────────────────────────────────────────
print("\n" + "="*50)
print("Seed complete! Summary:")
print(f"  Users       : {db.query(User).count()}")
print(f"  Categories  : {db.query(Category).count()}")
print(f"  Items       : {db.query(CatalogItem).count()}")
print(f"  Bookings    : {db.query(Booking).count()}")
print(f"  Notifications: {db.query(Notification).count()}")
print("="*50)
print("\nDemo credentials (password: Demo1234):")
print("  Admin    : admin@danmp.com")
print("  Moderator: mod@danmp.com")
print("  Provider : arjun@danmp.com / sneha@danmp.com / vikram@danmp.com")
print("  User     : aarav@danmp.com / meera@danmp.com / rohit@danmp.com")

db.close()
