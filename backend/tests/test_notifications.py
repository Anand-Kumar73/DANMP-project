"""
FCM-01 and notification tests from spec.
"""


def test_notifications_list(client, auth_headers):
    """GET /notifications returns feed with unread count."""
    r = client.get("/api/v1/notifications", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert "unread_count" in data


def test_preferences_default(client, auth_headers):
    """Notification preferences exist with boolean fields."""
    r = client.get("/api/v1/notifications/preferences", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "booking_updates" in data
    assert "new_messages" in data


def test_preferences_update(client, auth_headers):
    """PATCH preferences updates correctly."""
    r = client.patch("/api/v1/notifications/preferences", json={
        "new_messages": False
    }, headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["new_messages"] == False

    # Restore
    client.patch("/api/v1/notifications/preferences", json={
        "new_messages": True
    }, headers=auth_headers)


def test_device_token_register(client, auth_headers):
    """Register FCM device token → 201."""
    r = client.post("/api/v1/devices/register", json={
        "token": "test-fcm-token-abc123"
    }, headers=auth_headers)
    assert r.status_code == 201


def test_mark_all_read(client, auth_headers):
    """POST /notifications/read-all → 204."""
    r = client.post("/api/v1/notifications/read-all", headers=auth_headers)
    assert r.status_code == 204
