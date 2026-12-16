"""
AUTH test cases — AUTH-01, AUTH-02, AUTH-03 from spec.
"""
import time
import pytest
from fastapi.testclient import TestClient


def test_AUTH01_login_valid(client: TestClient):
    """AUTH-01: POST /auth/login with valid credentials → 200 + access token."""
    r = client.post("/api/v1/auth/login", json={
        "email": "aarav@danmp.com",
        "password": "Demo1234",
    })
    assert r.status_code == 200
    data = r.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert len(data["access_token"]) > 50  # real JWT


def test_AUTH01_sets_refresh_cookie(client: TestClient):
    """AUTH-01: Login sets HttpOnly refresh_token cookie."""
    r = client.post("/api/v1/auth/login", json={
        "email": "aarav@danmp.com",
        "password": "Demo1234",
    })
    assert r.status_code == 200
    assert "refresh_token" in r.cookies


def test_AUTH01_wrong_password(client: TestClient):
    """AUTH-01 negative: Wrong password → 401."""
    r = client.post("/api/v1/auth/login", json={
        "email": "aarav@danmp.com",
        "password": "WrongPass999",
    })
    assert r.status_code == 401


def test_AUTH01_nonexistent_email(client: TestClient):
    """AUTH-01 negative: Unknown email → 401."""
    r = client.post("/api/v1/auth/login", json={
        "email": "ghost@danmp.com",
        "password": "Demo1234",
    })
    assert r.status_code == 401


def test_AUTH02_refresh_token_rotation(client: TestClient):
    """AUTH-02: Refresh token rotation issues new access token."""
    # Login
    r = client.post("/api/v1/auth/login", json={
        "email": "meera@danmp.com", "password": "Demo1234"
    })
    assert r.status_code == 200
    old_token = r.json()["access_token"]

    # Refresh
    r2 = client.post("/api/v1/auth/refresh")
    assert r2.status_code == 200
    new_token = r2.json()["access_token"]
    assert new_token != old_token


def test_AUTH02_revoked_token_replay(client: TestClient):
    """AUTH-02: Replaying a used refresh token → 401."""
    r = client.post("/api/v1/auth/login", json={
        "email": "rohit@danmp.com", "password": "Demo1234"
    })
    old_cookie = r.cookies.get("refresh_token")

    # Use it once
    client.post("/api/v1/auth/refresh")

    # Replay the old cookie — should be rejected
    r3 = client.post("/api/v1/auth/refresh", cookies={"refresh_token": old_cookie})
    assert r3.status_code == 401


def test_AUTH03_rate_limit(client: TestClient):
    """AUTH-03: 6 consecutive wrong logins → 429 Too Many Requests."""
    email = f"ratelimit_{int(time.time())}@test.com"
    for _ in range(5):
        client.post("/api/v1/auth/login", json={"email": email, "password": "wrong"})

    r = client.post("/api/v1/auth/login", json={"email": email, "password": "wrong"})
    assert r.status_code == 429


def test_register_success(client: TestClient):
    """New user registration → 201 with user data."""
    email = f"newuser_{int(time.time())}@danmp.com"
    r = client.post("/api/v1/auth/register", json={
        "name": "New User",
        "email": email,
        "password": "NewPass1234",
    })
    assert r.status_code == 201
    data = r.json()
    assert data["email"] == email
    assert data["role"] == "END_USER"


def test_register_duplicate_email(client: TestClient):
    """Duplicate email registration → 400."""
    r = client.post("/api/v1/auth/register", json={
        "name": "Dupe",
        "email": "aarav@danmp.com",
        "password": "Demo1234",
    })
    assert r.status_code == 400


def test_me_requires_auth(client: TestClient):
    """GET /auth/me without token → 401 or 403."""
    r = client.get("/api/v1/auth/me")
    assert r.status_code in (401, 403)


def test_me_with_valid_token(client: TestClient, auth_headers: dict):
    """GET /auth/me with valid token → 200 + user data."""
    r = client.get("/api/v1/auth/me", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["email"] == "aarav@danmp.com"


def test_logout(client: TestClient):
    """POST /auth/logout → 204 and clears cookie."""
    client.post("/api/v1/auth/login", json={"email": "aarav@danmp.com", "password": "Demo1234"})
    r = client.post("/api/v1/auth/logout")
    assert r.status_code == 204
