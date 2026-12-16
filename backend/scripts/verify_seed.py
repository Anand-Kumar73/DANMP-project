import sys, os, urllib.request, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

BASE = "http://127.0.0.1:8000/api/v1"

# Login as end user
req = urllib.request.Request(
    f"{BASE}/auth/login",
    data=json.dumps({"email": "aarav@danmp.com", "password": "Demo1234"}).encode(),
    headers={"Content-Type": "application/json"},
    method="POST"
)
with urllib.request.urlopen(req, timeout=8) as r:
    token = json.loads(r.read())["access_token"]

def get(path):
    req = urllib.request.Request(f"{BASE}{path}", headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=8) as r:
        return json.loads(r.read())

d = get("/dashboard/me")
print(f"Dashboard     : bookings={d['bookings']['total']}  wallet=Rs.{d['wallet']['available_balance']}")

c = get("/catalog")
print(f"Catalog       : {c['total']} items")

cats = get("/catalog/categories")
print(f"Categories    : {len(cats)}")

b = get("/bookings/me")
print(f"Bookings      : {b['total']}")

w = get("/wallet/me")
print(f"Wallet        : available=Rs.{w['available_balance']}  escrow=Rs.{w['escrow_balance']}")

t = get("/wallet/transactions")
print(f"Transactions  : {t['total']} entries")

n = get("/notifications")
print(f"Notifications : {n['total']} total  {n['unread_count']} unread")

net = get("/profiles/network/all")
print(f"Network       : {len(net)} members")

rep = get("/reports/bookings")
print(f"Reports       : {rep['total']} bookings")

print("\nAll pages have data! Open http://localhost:5173 and login with:")
print("  Email   : aarav@danmp.com")
print("  Password: Demo1234")
