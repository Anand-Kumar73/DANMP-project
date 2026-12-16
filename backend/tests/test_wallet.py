"""
WAL test cases — WAL-01, WAL-02 from spec.
"""


def test_WAL01_insufficient_balance(client, auth_headers):
    """WAL-01: Payout more than available balance → 422."""
    r = client.post("/api/v1/wallet/payout", json={
        "amount": "9999999.00"
    }, headers=auth_headers)
    assert r.status_code == 422


def test_WAL02_topup_increases_balance(client, auth_headers):
    """WAL-02: Topup increases available_balance."""
    # Get initial balance
    r1 = client.get("/api/v1/wallet/me", headers=auth_headers)
    initial = float(r1.json()["available_balance"])

    # Top up
    client.post("/api/v1/wallet/topup", json={"amount": "100.00"}, headers=auth_headers)

    # Check new balance
    r2 = client.get("/api/v1/wallet/me", headers=auth_headers)
    new_balance = float(r2.json()["available_balance"])
    assert new_balance == initial + 100.0


def test_wallet_requires_auth(client):
    """GET /wallet/me without token → 401 or 403."""
    r = client.get("/api/v1/wallet/me")
    assert r.status_code in (401, 403)


def test_transactions_list(client, auth_headers):
    """GET /wallet/transactions returns ledger entries."""
    r = client.get("/api/v1/wallet/transactions", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert "total" in data


def test_topup_negative_rejected(client, auth_headers):
    """Negative topup amount → 422."""
    r = client.post("/api/v1/wallet/topup", json={"amount": "-100.00"}, headers=auth_headers)
    assert r.status_code == 422


def test_topup_zero_rejected(client, auth_headers):
    """Zero topup amount → 422."""
    r = client.post("/api/v1/wallet/topup", json={"amount": "0"}, headers=auth_headers)
    assert r.status_code == 422
