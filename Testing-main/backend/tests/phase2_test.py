"""Phase 2 backend tests — Emergent OAuth, workspaces, documents+AI, RBAC, members, analytics, export."""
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
def member_user():
    """Second user, will be invited as 'viewer' by admin."""
    s = _client()
    email = f"test_member_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"email": email, "password": "Test1234!", "name": "Member User", "company_name": "Member Co"})
    assert r.status_code == 200, r.text
    s.email = email
    s.user_id = r.json()["id"]
    return s


# ---------- Emergent Auth ----------
def test_emergent_session_missing_id():
    r = requests.post(f"{API}/auth/emergent/session", json={})
    assert r.status_code == 400


def test_emergent_session_invalid_id():
    r = requests.post(f"{API}/auth/emergent/session", json={"session_id": f"invalid-{uuid.uuid4().hex}"})
    assert r.status_code == 401, f"expected 401, got {r.status_code} {r.text}"


# ---------- /auth/me with workspace fields ----------
def test_auth_me_has_workspace_fields(admin):
    r = admin.get(f"{API}/auth/me")
    assert r.status_code == 200
    d = r.json()
    assert "workspace_id" in d
    assert "role" in d
    assert d["workspace_id"] == admin.user_id
    assert d["role"] == "owner"


# ---------- /workspaces ----------
def test_workspaces_list_owner_only(admin):
    r = admin.get(f"{API}/workspaces")
    assert r.status_code == 200
    arr = r.json()
    assert isinstance(arr, list) and len(arr) >= 1
    # owns own workspace
    assert any(w["workspace_id"] == admin.user_id and w["role"] == "owner" for w in arr)


# ---------- Members CRUD + RBAC ----------
def test_members_invite_update_delete(admin, member_user):
    # Invite member_user as 'viewer'
    r = admin.post(f"{API}/members", json={"email": member_user.email, "role": "viewer"})
    assert r.status_code == 200, r.text
    m = r.json()
    assert m["role"] == "viewer"
    assert m["user_email"] == member_user.email
    assert m["workspace_id"] == admin.user_id
    member_id = m["id"]

    # List members
    rl = admin.get(f"{API}/members")
    assert rl.status_code == 200
    assert any(x["id"] == member_id for x in rl.json())

    # member sees admin's workspace in their /workspaces
    rw = member_user.get(f"{API}/workspaces")
    assert rw.status_code == 200
    arr = rw.json()
    assert any(w["workspace_id"] == admin.user_id and w["role"] == "viewer" for w in arr)

    # Update role to staff
    ru = admin.put(f"{API}/members/{member_id}", json={"role": "staff"})
    assert ru.status_code == 200
    assert ru.json()["role"] == "staff"

    # Non-admin cannot list members (member_user logged in, his own workspace, role=owner there → ok)
    # but on admin's workspace as staff (not admin), should be 403
    headers = {"X-Workspace-Id": admin.user_id}
    rm = member_user.get(f"{API}/members", headers=headers)
    assert rm.status_code == 403, f"staff should not list members: {rm.status_code}"

    # set back to viewer for RBAC tests below
    admin.put(f"{API}/members/{member_id}", json={"role": "viewer"})


def test_member_invite_invalid_role(admin):
    r = admin.post(f"{API}/members", json={"email": f"x_{uuid.uuid4().hex[:6]}@example.com", "role": "godmode"})
    assert r.status_code == 400


def test_non_admin_cannot_add_member(member_user, admin):
    # member_user acting on admin's workspace as viewer
    headers = {"X-Workspace-Id": admin.user_id}
    r = member_user.post(f"{API}/members", headers=headers, json={"email": "x@example.com", "role": "viewer"})
    assert r.status_code == 403


# ---------- RBAC enforcement on entities ----------
def test_viewer_can_read_but_not_write(member_user, admin):
    headers = {"X-Workspace-Id": admin.user_id}
    # admin seeds a property
    p = admin.post(f"{API}/properties", json={"name": "TEST_rbac_prop"}).json()

    # viewer: GET ok
    rg = member_user.get(f"{API}/properties", headers=headers)
    assert rg.status_code == 200
    assert any(i["id"] == p["id"] for i in rg.json())

    # viewer: POST → 403
    rp = member_user.post(f"{API}/properties", headers=headers, json={"name": "TEST_should_fail"})
    assert rp.status_code == 403, f"viewer POST got {rp.status_code}"

    # viewer: PUT → 403
    ru = member_user.put(f"{API}/properties/{p['id']}", headers=headers, json={"name": "hacked"})
    assert ru.status_code == 403

    # viewer: DELETE → 403
    rd = member_user.delete(f"{API}/properties/{p['id']}", headers=headers)
    assert rd.status_code == 403

    # cleanup
    admin.delete(f"{API}/properties/{p['id']}")


def test_viewer_cannot_update_brand(member_user, admin):
    headers = {"X-Workspace-Id": admin.user_id}
    r = member_user.put(f"{API}/brand", headers=headers, json={"theme": "night"})
    assert r.status_code == 403


# ---------- Documents: upload + classify ----------
@pytest.fixture(scope="module")
def uploaded_doc(admin):
    text = b"Receipt R-001. John Doe paid PGK 1500 on 2026-04-25 for rent."
    files = {"file": ("receipt.txt", io.BytesIO(text), "text/plain")}
    # multipart needs no Content-Type header
    s = requests.Session()
    s.cookies.update(admin.cookies)
    r = s.post(f"{API}/documents/upload", files=files)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["classification"] is not None
    assert d["classification"] != ""
    assert "fields" in d
    assert d["filename"] == "receipt.txt"
    assert d["size"] == len(text)
    assert "user_id" not in d
    return d


def test_document_upload_classifies(uploaded_doc):
    # rule-based fallback OR Claude — should be Receipt
    assert uploaded_doc["classification"] in ("Receipt", "Invoice", "Unknown", "Tenant Info", "Property Info", "Maintenance")
    assert isinstance(uploaded_doc["fields"], dict)


def test_classify_stateless(admin):
    body = {"text": "Invoice INV-22, Bill to: ACME Ltd, Amount due: PGK 999.00", "filename": "invoice.txt"}
    r = admin.post(f"{API}/documents/classify", json=body)
    assert r.status_code == 200
    data = r.json()
    assert "classification" in data
    assert "confidence" in data
    assert "fields" in data
    assert "summary" in data


def test_documents_list_excludes_extracted_text(admin, uploaded_doc):
    r = admin.get(f"{API}/documents")
    assert r.status_code == 200
    arr = r.json()
    found = next((d for d in arr if d["id"] == uploaded_doc["id"]), None)
    assert found is not None
    assert "extracted_text" not in found
    assert "user_id" not in found


def test_document_get_includes_extracted_text(admin, uploaded_doc):
    r = admin.get(f"{API}/documents/{uploaded_doc['id']}")
    assert r.status_code == 200
    d = r.json()
    assert "extracted_text" in d
    assert "Receipt R-001" in d["extracted_text"]


def test_document_update_classification(admin, uploaded_doc):
    r = admin.put(f"{API}/documents/{uploaded_doc['id']}", json={"classification": "Invoice"})
    assert r.status_code == 200
    assert r.json()["classification"] == "Invoice"


def test_document_download(admin, uploaded_doc):
    r = admin.get(f"{API}/documents/{uploaded_doc['id']}/download")
    assert r.status_code == 200
    assert b"Receipt R-001" in r.content


def test_document_soft_delete(admin, uploaded_doc):
    r = admin.delete(f"{API}/documents/{uploaded_doc['id']}")
    assert r.status_code == 200
    # not in list
    arr = admin.get(f"{API}/documents").json()
    assert not any(d["id"] == uploaded_doc["id"] for d in arr)
    # GET still returns with is_deleted=True
    r2 = admin.get(f"{API}/documents/{uploaded_doc['id']}")
    assert r2.status_code == 200
    assert r2.json()["is_deleted"] is True


# ---------- Analytics ----------
def test_analytics_overview(admin):
    # seed an expense and rental in this month
    rr = admin.post(f"{API}/rental_register", json={"period": "2026-01-15", "amount_paid": 800, "status": "paid"}).json()
    ex1 = admin.post(f"{API}/expenses", json={"date": "2026-01-10", "amount": 100, "category": "Utilities"}).json()
    ex2 = admin.post(f"{API}/expenses", json={"date": "2026-01-12", "amount": 250, "category": "Repairs"}).json()
    try:
        r = admin.get(f"{API}/analytics/overview")
        assert r.status_code == 200
        d = r.json()
        assert "trends" in d and isinstance(d["trends"], list)
        assert len(d["trends"]) == 6
        for t in d["trends"]:
            assert {"month", "income", "outflow", "net"} <= set(t.keys())
        assert "expense_mix" in d
        # sorted desc by amount
        amounts = [c["amount"] for c in d["expense_mix"]]
        assert amounts == sorted(amounts, reverse=True)
        assert "occupancy" in d
        assert {"total", "occupied", "vacant", "rate"} <= set(d["occupancy"].keys())
    finally:
        admin.delete(f"{API}/rental_register/{rr['id']}")
        admin.delete(f"{API}/expenses/{ex1['id']}")
        admin.delete(f"{API}/expenses/{ex2['id']}")


# ---------- Export ----------
def test_export_all(admin):
    r = admin.get(f"{API}/export/all")
    assert r.status_code == 200
    d = r.json()
    assert d["workspace_id"] == admin.user_id
    assert "exported_at" in d
    expected = ["properties", "units", "tenants", "rental_register", "maintenance",
                "insurance", "valuation", "water", "landrates", "garbage", "expenses",
                "invoices", "documents", "brand_settings"]
    for k in expected:
        assert k in d, f"missing {k} in export"
    # 12 entity collections
    entity_lists = ["properties", "units", "tenants", "rental_register", "maintenance",
                    "insurance", "valuation", "water", "landrates", "garbage", "expenses", "invoices"]
    for k in entity_lists:
        assert isinstance(d[k], list)


# ---------- Cleanup ----------
def test_cleanup_member(admin, member_user):
    rl = admin.get(f"{API}/members").json()
    for m in rl:
        if m["user_email"] == member_user.email:
            admin.delete(f"{API}/members/{m['id']}")
