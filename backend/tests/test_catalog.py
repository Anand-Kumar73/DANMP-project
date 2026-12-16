"""
CAT test cases — catalog RBAC and LEFT JOIN.
"""


def test_CAT01_unverified_user_cannot_create_item(client, auth_headers):
    """CAT-01: END_USER cannot create catalog item → 403."""
    r = client.post("/api/v1/catalog", json={
        "title": "Test Service",
        "unit_price": "500.00",
    }, headers=auth_headers)
    assert r.status_code == 403


def test_catalog_list_public(client):
    """Catalog listing is public — no auth needed."""
    r = client.get("/api/v1/catalog")
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert "total" in data


def test_catalog_has_seeded_items(client):
    """Seeded catalog has 10 items."""
    r = client.get("/api/v1/catalog?page_size=50")
    assert r.status_code == 200
    assert r.json()["total"] >= 10


def test_categories_left_join(client):
    """Categories endpoint returns all categories including empty ones."""
    r = client.get("/api/v1/catalog/categories")
    assert r.status_code == 200
    cats = r.json()
    assert len(cats) >= 5
    # active_items field present (LEFT JOIN result)
    for c in cats:
        assert "active_items" in c
        assert c["active_items"] >= 0


def test_catalog_search(client):
    """Search by keyword returns filtered results."""
    r = client.get("/api/v1/catalog?q=Python")
    assert r.status_code == 200
    items = r.json()["items"]
    for item in items:
        assert "python" in item["title"].lower()


def test_provider_can_create_item(client, provider_headers):
    """Provider role can create catalog item → 201."""
    r = client.post("/api/v1/catalog", json={
        "title": "Test Mentorship Session",
        "unit_price": "999.00",
        "description": "Test item",
    }, headers=provider_headers)
    assert r.status_code == 201
    data = r.json()
    assert data["title"] == "Test Mentorship Session"
    assert data["status"] == "DRAFT"
