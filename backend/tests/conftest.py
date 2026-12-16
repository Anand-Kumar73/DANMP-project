"""
Pytest configuration — test DB, test client, fixtures.
Uses the real NeonDB with rollback after each test.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.main import app
from app.infrastructure.database import SessionLocal, get_db


@pytest.fixture(scope="session")
def client():
    """FastAPI test client shared across session."""
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


@pytest.fixture()
def db():
    """DB session that rolls back after each test."""
    session: Session = SessionLocal()
    try:
        yield session
    finally:
        session.rollback()
        session.close()


@pytest.fixture()
def auth_headers(client):
    """Login as existing seed user and return auth headers."""
    r = client.post("/api/v1/auth/login", json={
        "email": "aarav@danmp.com",
        "password": "Demo1234",
    })
    assert r.status_code == 200
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def provider_headers(client):
    """Login as provider."""
    r = client.post("/api/v1/auth/login", json={
        "email": "arjun@danmp.com",
        "password": "Demo1234",
    })
    assert r.status_code == 200
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(client):
    """Login as admin."""
    r = client.post("/api/v1/auth/login", json={
        "email": "admin@danmp.com",
        "password": "Demo1234",
    })
    assert r.status_code == 200
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
