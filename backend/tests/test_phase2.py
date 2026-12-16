"""
Phase 2 live API tests — run with:
  python tests/test_phase2.py
"""
import urllib.request
import json
import sys

BASE = "http://127.0.0.1:8000/api/v1"
PASS = []
FAIL = []


def post(path, body, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=json.dumps(body).encode(),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


def get(path, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{BASE}{path}", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


def check(label, condition, detail=""):
    if condition:
        PASS.append(label)
        print(f"  PASS  {label}  {detail}")
    else:
        FAIL.append(label)
        print(f"  FAIL  {label}  {detail}")


print("\n=== Phase 2 API Tests ===\n")

# 1. Register new user (use unique email each run)
import time
unique_email = f"phase2_{int(time.time())}@danmp.com"
s, r = post("/auth/register", {"name": "Phase2 User", "email": unique_email, "password": "Test1234"})
check("AUTH-REGISTER", s == 201, f"status={s} email={unique_email}")

# 2. Login
s, r = post("/auth/login", {"email": unique_email, "password": "Test1234"})
check("AUTH-LOGIN", s == 200 and "access_token" in r, f"status={s}")
token = r.get("access_token", "")

# 3. Me
s, r = get("/auth/me", token)
check("AUTH-ME", s == 200 and r.get("role") == "END_USER", f"role={r.get('role')}")

# 4. Dashboard
s, r = get("/dashboard/me", token)
check("DASHBOARD", s == 200 and "bookings" in r, f"bookings_total={r.get('bookings', {}).get('total')}")

# 5. Wallet topup
s, r = post("/wallet/topup", {"amount": "2000.00"}, token)
check("WALLET-TOPUP", s == 201 and r.get("entry_type") == "TOPUP", f"amount={r.get('amount')}")

# 6. Wallet balance
s, r = get("/wallet/me", token)
check("WALLET-BALANCE", s == 200 and float(r.get("available_balance", 0)) == 2000.0, f"balance={r.get('available_balance')}")

# 7. Wallet insufficient payout
s, r = post("/wallet/payout", {"amount": "99999.00"}, token)
check("WALLET-INSUFFICIENT", s == 422, f"status={s}")

# 8. Transactions list
s, r = get("/wallet/transactions", token)
check("WALLET-TRANSACTIONS", s == 200 and "items" in r, f"count={r.get('total')}")

# 9. Catalog categories (LEFT JOIN)
s, r = get("/catalog/categories")
check("CATALOG-CATEGORIES", s == 200 and isinstance(r, list), f"count={len(r)}")

# 10. Catalog items list
s, r = get("/catalog")
check("CATALOG-LIST", s == 200 and "items" in r, f"total={r.get('total')}")

# 11. RBAC — END_USER cannot create catalog item
s, r = post("/catalog", {"title": "Test", "unit_price": "100"}, token)
check("RBAC-CATALOG-WRITE", s == 403, f"status={s}")

# 12. Profile
s, r = get("/profiles/me", token)
check("PROFILE-ME", s == 200 and r.get("verification_status") == "UNVERIFIED", f"status={r.get('verification_status')}")

# 13. Profile update
s, r2 = post("/profiles/me", {"bio": "Alumni 2020"}, token)
# PATCH not POST — fix
import urllib.request as ur
req = ur.Request(f"{BASE}/profiles/me", data=json.dumps({"bio": "Alumni 2020"}).encode(),
                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
                 method="PATCH")
try:
    with ur.urlopen(req, timeout=10) as resp:
        r2 = json.loads(resp.read())
        check("PROFILE-UPDATE", r2.get("bio") == "Alumni 2020", f"bio={r2.get('bio')}")
except Exception as e:
    check("PROFILE-UPDATE", False, str(e))

# 14. Network SELF JOIN
s, r = get("/profiles/network/all", token)
check("NETWORK-SELF-JOIN", s == 200 and isinstance(r, list), f"members={len(r)}")

# 15. Notifications
s, r = get("/notifications", token)
check("NOTIFICATIONS", s == 200 and "unread_count" in r, f"unread={r.get('unread_count')}")

# 16. Notification preferences
s, r = get("/notifications/preferences", token)
check("NOTIF-PREFS", s == 200 and "booking_updates" in r, f"booking_updates={r.get('booking_updates')}")

# 17. Reports — bookings (scoped to user)
s, r = get("/reports/bookings", token)
check("REPORTS-BOOKINGS", s == 200 and "items" in r, f"total={r.get('total')}")

# 18. Reports — revenue requires moderator/admin
s, r = get("/reports/revenue", token)
check("RBAC-REPORTS-REVENUE", s == 403, f"status={s}")

# 19. Chat conversation create
s, r = post("/conversations", {"type": "SUPPORT", "title": "Test chat", "member_ids": []}, token)
check("CHAT-CREATE", s == 201 and "id" in r, f"status={s}")
convo_id = r.get("id")

# 20. Chat list
s, r = get("/conversations", token)
check("CHAT-LIST", s == 200 and len(r) >= 1, f"count={len(r)}")

# 21. Chat messages
if convo_id:
    s, r = get(f"/conversations/{convo_id}/messages", token)
    check("CHAT-MESSAGES", s == 200 and "items" in r, f"total={r.get('total')}")

# Summary
print(f"\n{'='*40}")
print(f"PASSED: {len(PASS)}/{len(PASS)+len(FAIL)}")
if FAIL:
    print(f"FAILED: {FAIL}")
sys.exit(0 if not FAIL else 1)
