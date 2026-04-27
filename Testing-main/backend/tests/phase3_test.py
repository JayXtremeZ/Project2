"""Phase 3 backend tests — Notifications, Google Drive (unconfigured), Sync API, Auto-link on document upload."""
import os
import io
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://property-manager-pro-17.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@landlord.app"
ADMIN_PASSWORD = "admin123"


def _client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Fixtures ----------
@pytest.fixture(scope="module")
def admin():
    s = _client()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    me = s.get(f"{API}/auth/me").json()
    s.user_id = me["id"]
    s.email = me["email"]
    return s


@pytest.fixture(scope="module")
def viewer_user(admin):
    """Register a fresh user, invite as viewer to admin's workspace."""
    s = _client()
    email = f"test_viewer_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"email": email, "password": "Test1234!", "name": "Viewer", "company_name": "Vco"})
    assert r.status_code == 200, r.text
    s.email = email
    s.user_id = r.json()["id"]

    # admin invites as viewer
    inv = admin.post(f"{API}/members", json={"email": email, "role": "viewer"})
    assert inv.status_code == 200, inv.text
    s.member_id = inv.json()["id"]
    yield s
    # cleanup
    try:
        admin.delete(f"{API}/members/{s.member_id}")
    except Exception:
        pass


# ---------- Notifications ----------
def test_notifications_list_empty_or_array(admin):
    r = admin.get(f"{API}/notifications")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_notifications_unread_count(admin):
    r = admin.get(f"{API}/notifications/unread-count")
    assert r.status_code == 200
    d = r.json()
    assert "count" in d
    assert isinstance(d["count"], int)


def test_scan_rent_due_creates_idempotent(admin):
    # seed rent rows: one overdue (unpaid), one due_soon (in 3 days), one paid (no notif)
    today = __import__("datetime").date.today()
    overdue = (today - __import__("datetime").timedelta(days=10)).isoformat()
    due_soon = (today + __import__("datetime").timedelta(days=3)).isoformat()
    paid_due = (today + __import__("datetime").timedelta(days=1)).isoformat()

    r1 = admin.post(f"{API}/rental_register", json={
        "tenant_name": "TEST_phase3_overdue", "due_date": overdue, "status": "unpaid", "rental_amount": 1000
    }).json()
    r2 = admin.post(f"{API}/rental_register", json={
        "tenant_name": "TEST_phase3_soon", "due_date": due_soon, "status": "unpaid", "rental_amount": 1500
    }).json()
    r3 = admin.post(f"{API}/rental_register", json={
        "tenant_name": "TEST_phase3_paid", "due_date": paid_due, "status": "paid", "rental_amount": 1500
    }).json()
    try:
        before = admin.get(f"{API}/notifications").json()
        before_ids = {n["id"] for n in before}

        rs1 = admin.post(f"{API}/notifications/scan-rent-due")
        assert rs1.status_code == 200, rs1.text
        first = rs1.json()
        assert "created" in first
        assert first["created"] >= 2

        # Idempotent: second call should create 0
        rs2 = admin.post(f"{API}/notifications/scan-rent-due")
        assert rs2.status_code == 200
        assert rs2.json()["created"] == 0

        # New notifications include rent.overdue and rent.due_soon kinds
        after = admin.get(f"{API}/notifications").json()
        new = [n for n in after if n["id"] not in before_ids]
        kinds = {n["kind"] for n in new}
        assert "rent.overdue" in kinds
        assert "rent.due_soon" in kinds
    finally:
        admin.delete(f"{API}/rental_register/{r1['id']}")
        admin.delete(f"{API}/rental_register/{r2['id']}")
        admin.delete(f"{API}/rental_register/{r3['id']}")


def test_scan_rent_due_requires_write(admin, viewer_user):
    headers = {"X-Workspace-Id": admin.user_id}
    r = viewer_user.post(f"{API}/notifications/scan-rent-due", headers=headers)
    assert r.status_code == 403, f"viewer should not scan: {r.status_code}"


def test_notification_mark_read_and_delete(admin):
    # ensure at least one notification by scanning
    today = __import__("datetime").date.today()
    overdue = (today - __import__("datetime").timedelta(days=5)).isoformat()
    rr = admin.post(f"{API}/rental_register", json={
        "tenant_name": "TEST_phase3_markread", "due_date": overdue, "status": "unpaid", "rental_amount": 500
    }).json()
    try:
        admin.post(f"{API}/notifications/scan-rent-due")
        notifs = admin.get(f"{API}/notifications?unread_only=true").json()
        assert len(notifs) >= 1
        nid = notifs[0]["id"]

        # mark read
        rmr = admin.post(f"{API}/notifications/{nid}/read")
        assert rmr.status_code == 200
        assert rmr.json()["ok"] is True

        # mark all
        rma = admin.post(f"{API}/notifications/mark-all-read")
        assert rma.status_code == 200

        cnt = admin.get(f"{API}/notifications/unread-count").json()["count"]
        assert cnt == 0

        # delete
        rd = admin.delete(f"{API}/notifications/{nid}")
        assert rd.status_code == 200
        # 404 on second delete
        rd2 = admin.delete(f"{API}/notifications/{nid}")
        assert rd2.status_code == 404
    finally:
        admin.delete(f"{API}/rental_register/{rr['id']}")


# ---------- Auto-link on document upload ----------
def test_document_upload_autolinks_tenant(admin):
    # create tenant
    t = admin.post(f"{API}/tenants", json={"full_name": "Jane Smith"}).json()
    try:
        text = b"Receipt R-002. Jane Smith paid PGK 2000 on 2026-04-26"
        files = {"file": ("receipt.txt", io.BytesIO(text), "text/plain")}
        s = requests.Session()
        s.cookies.update(admin.cookies)
        r = s.post(f"{API}/documents/upload", files=files)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d.get("linked_entity_type") == "tenant", f"expected tenant, got {d.get('linked_entity_type')} | doc={d}"
        assert d.get("linked_entity_name") == "Jane Smith"
        assert d.get("linked_entity_id") == t["id"]
        # cleanup doc
        admin.delete(f"{API}/documents/{d['id']}")
    finally:
        admin.delete(f"{API}/tenants/{t['id']}")


# ---------- Google Drive (unconfigured) ----------
def test_drive_status_unconfigured(admin):
    r = admin.get(f"{API}/drive/status")
    assert r.status_code == 200
    d = r.json()
    assert d["configured"] is False
    assert d["connected"] is False
    assert "redirect_uri" in d


def test_drive_connect_unconfigured_400(admin):
    r = admin.get(f"{API}/drive/connect")
    assert r.status_code == 400
    assert "not configured" in r.text.lower() or "google drive" in r.text.lower()


def test_drive_files_not_connected_400(admin):
    r = admin.get(f"{API}/drive/files")
    assert r.status_code == 400
    assert "not connected" in r.text.lower()


def test_drive_import_not_connected_400(admin):
    r = admin.post(f"{API}/drive/import/fake-file-id")
    assert r.status_code == 400
    assert "not connected" in r.text.lower()


# ---------- Sync API ----------
def test_sync_pull_returns_collections(admin):
    r = admin.get(f"{API}/sync/pull?since=2020-01-01T00:00:00Z")
    assert r.status_code == 200
    d = r.json()
    assert d["workspace_id"] == admin.user_id
    assert "server_time" in d
    assert d["since"] == "2020-01-01T00:00:00Z"
    assert "collections" in d
    expected = ["properties", "units", "tenants", "rental_register", "maintenance",
                "insurance", "valuation", "water", "landrates", "garbage", "expenses",
                "invoices", "documents"]
    for k in expected:
        assert k in d["collections"], f"missing {k} in sync pull"
        assert isinstance(d["collections"][k], list)


def test_sync_push_last_write_wins(admin):
    rid = f"sync-test-{uuid.uuid4().hex[:8]}"
    body1 = {"collections": {"properties": [{"id": rid, "name": "Sync House", "updated_at": "2030-01-01T00:00:00Z"}]}}
    r1 = admin.post(f"{API}/sync/push", json=body1)
    assert r1.status_code == 200, r1.text
    d1 = r1.json()
    assert d1["applied"]["properties"] == 1
    assert d1["skipped"]["properties"] == 0

    # re-push older — should be skipped
    body2 = {"collections": {"properties": [{"id": rid, "name": "Older", "updated_at": "2025-01-01T00:00:00Z"}]}}
    r2 = admin.post(f"{API}/sync/push", json=body2)
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["applied"]["properties"] == 0
    assert d2["skipped"]["properties"] == 1

    # Confirm value remained 'Sync House'
    g = admin.get(f"{API}/properties").json()
    found = next((x for x in g if x["id"] == rid), None)
    assert found is not None
    assert found["name"] == "Sync House"

    # cleanup
    admin.delete(f"{API}/properties/{rid}")


def test_sync_push_rejects_unknown_collection(admin):
    body = {"collections": {"users": [{"id": "x", "updated_at": "2030-01-01T00:00:00Z"}]}}
    r = admin.post(f"{API}/sync/push", json=body)
    assert r.status_code == 200
    d = r.json()
    assert "users" in d.get("rejected", [])


def test_sync_push_viewer_403(admin, viewer_user):
    headers = {"X-Workspace-Id": admin.user_id}
    body = {"collections": {"properties": [{"id": "vt-1", "name": "x", "updated_at": "2030-01-01T00:00:00Z"}]}}
    r = viewer_user.post(f"{API}/sync/push", headers=headers, json=body)
    assert r.status_code == 403
