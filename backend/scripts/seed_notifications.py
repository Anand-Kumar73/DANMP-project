import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.infrastructure.database import SessionLocal
from app.models.user import User
from app.models.booking import Booking
from app.models.notification import Notification, NotificationType

db = SessionLocal()

def get(email):
    return db.query(User).filter(User.email == email).first()

user1  = get("aarav@danmp.com")
user2  = get("meera@danmp.com")
user3  = get("rohit@danmp.com")
user4  = get("ananya@danmp.com")
prov1  = get("arjun@danmp.com")
prov2  = get("sneha@danmp.com")

notifs = [
    Notification(user_id=user1.id, type=NotificationType.BOOKING_CONFIRMED,
        title="Booking Confirmed!", body="Your session with Arjun Nair is confirmed.", route="/bookings", is_read=False),
    Notification(user_id=user1.id, type=NotificationType.PAYMENT_SETTLED,
        title="Payment Settled", body="Rs. 1500 settled for Full Stack Mentorship.", route="/wallet", is_read=True),
    Notification(user_id=user2.id, type=NotificationType.BOOKING_CONFIRMED,
        title="Session Confirmed", body="Figma Workshop confirmed with Sneha Kapoor.", route="/bookings", is_read=False),
    Notification(user_id=user3.id, type=NotificationType.PAYMENT_SETTLED,
        title="Payment Received", body="Rs. 2500 settled for Investment Planning.", route="/wallet", is_read=True),
    Notification(user_id=user4.id, type=NotificationType.SYSTEM,
        title="Welcome to DANMP!", body="Complete your profile to get verified.", route="/profile/verification", is_read=False),
    Notification(user_id=prov1.id, type=NotificationType.BOOKING_CONFIRMED,
        title="New Booking Request", body="Aarav Patel has requested a session.", route="/bookings", is_read=False),
    Notification(user_id=prov2.id, type=NotificationType.PAYMENT_SETTLED,
        title="Payment Received", body="Rs. 1800 received for UI/UX Portfolio Review.", route="/wallet", is_read=False),
]

for n in notifs:
    db.add(n)

db.commit()

from app.models.catalog import Category, CatalogItem
from app.models.booking import Booking

print("Final counts:")
print(f"  Users        : {db.query(User).count()}")
print(f"  Categories   : {db.query(Category).count()}")
print(f"  Catalog Items: {db.query(CatalogItem).count()}")
print(f"  Bookings     : {db.query(Booking).count()}")
print(f"  Notifications: {db.query(Notification).count()}")
print("\nDemo credentials (password: Demo1234):")
print("  Admin    : admin@danmp.com")
print("  Provider : arjun@danmp.com")
print("  User     : aarav@danmp.com / meera@danmp.com / rohit@danmp.com")

db.close()
print("\nSeed complete!")
