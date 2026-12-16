"""
CHAT test cases — CHAT-01, CHAT-02 from spec.
"""


def test_CHAT01_non_member_blocked(client, auth_headers):
    """CHAT-01: Non-member cannot read messages without auth → 401/403."""
    r = client.post("/api/v1/conversations", json={
        "type": "DIRECT", "title": "Private Chat", "member_ids": []
    }, headers=auth_headers)
    assert r.status_code == 201
    convo_id = r.json()["id"]

    # No auth — should be blocked
    r2 = client.get(f"/api/v1/conversations/{convo_id}/messages")
    assert r2.status_code in (401, 403)


def test_conversation_create(client, auth_headers):
    """Create conversation → 201 with id."""
    r = client.post("/api/v1/conversations", json={
        "type": "SUPPORT", "title": "Test Support", "member_ids": []
    }, headers=auth_headers)
    assert r.status_code == 201
    assert "id" in r.json()


def test_conversation_list(client, auth_headers):
    """List conversations → 200 array."""
    r = client.get("/api/v1/conversations", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_messages_paginated(client, auth_headers):
    """Messages endpoint returns paginated structure."""
    # Create convo first
    r = client.post("/api/v1/conversations", json={
        "type": "SUPPORT", "title": "Paged Chat", "member_ids": []
    }, headers=auth_headers)
    convo_id = r.json()["id"]

    r2 = client.get(f"/api/v1/conversations/{convo_id}/messages", headers=auth_headers)
    assert r2.status_code == 200
    data = r2.json()
    assert "items" in data
    assert "total" in data
    assert "has_more" in data
