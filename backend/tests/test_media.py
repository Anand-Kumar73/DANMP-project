"""
FILE-01 media vault tests from spec.
"""
import io


def test_FILE01_blocked_mime_type(client, auth_headers):
    """FILE-01: Upload .exe renamed as .pdf — blocked by MIME & magic-byte check → 422."""
    # Simulate executable content with wrong extension
    fake_exe = b"MZ\x90\x00\x03\x00\x00\x00"  # EXE magic bytes
    r = client.post("/api/v1/files",
        files={"file": ("malware.pdf", io.BytesIO(fake_exe), "application/x-msdownload")},
        headers=auth_headers,
    )
    assert r.status_code == 422


def test_FILE01_blocked_spoofed_pdf_magic_bytes(client, auth_headers):
    """FILE-01: .exe bytes claiming Content-Type application/pdf must also be blocked → 422."""
    fake_exe = b"MZ\x90\x00\x03\x00\x00\x00"
    r = client.post("/api/v1/files",
        files={"file": ("malware.pdf", io.BytesIO(fake_exe), "application/pdf")},
        headers=auth_headers,
    )
    assert r.status_code == 422


def test_upload_valid_pdf(client, auth_headers):
    """Valid PDF upload → 201 with metadata."""
    pdf_content = b"%PDF-1.4 test content"
    r = client.post("/api/v1/files",
        files={"file": ("test_doc.pdf", io.BytesIO(pdf_content), "application/pdf")},
        headers=auth_headers,
    )
    assert r.status_code == 201
    data = r.json()
    assert data["original_filename"] == "test_doc.pdf"
    assert data["mime_type"] == "application/pdf"


def test_FILE01_unauthorized_download(client, auth_headers, provider_headers):
    """FILE-01: User cannot download another user's file → 403."""
    # Upload as end user
    pdf_content = b"%PDF-1.4 private doc"
    r = client.post("/api/v1/files",
        files={"file": ("private.pdf", io.BytesIO(pdf_content), "application/pdf")},
        headers=auth_headers,
    )
    assert r.status_code == 201
    file_id = r.json()["id"]

    # Try to download as provider (different user)
    r2 = client.get(f"/api/v1/files/{file_id}/download", headers=provider_headers)
    assert r2.status_code == 403


def test_my_files_list(client, auth_headers):
    """GET /files/my returns user's files."""
    r = client.get("/api/v1/files/my", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_announcements_list(client, auth_headers):
    """GET /files/announcements returns public announcements."""
    r = client.get("/api/v1/files/announcements", headers=auth_headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)
