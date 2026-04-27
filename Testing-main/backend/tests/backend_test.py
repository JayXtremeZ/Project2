"""Backend tests for Landlord SaaS — auth, brand, CRUD, dashboard, multi-tenant isolation."""
import os
import uuid
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://property-manager-pro-17.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@landlord.app"
ADMIN_PASSWORD = "admin123"

ENTITIES = [
    "properties", "units", "tenants", "rental_register", "maintenance",
    "insurance", "valuation", "water", "landrates", "garbage", "expenses", "invoices",
]


def _client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_session():
    s = _client()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    assert "access_token" in s.cookies, "access_token cookie missing"
    assert "refresh_token" in s.cookies, "refresh_token cookie missing"
    return s


@pytest.fixture(scope="module")
def user_a():
    s = _client()
    email = f"test_user_a_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"email": email, "password": "Test1234!", "name": "User A", "company_name": "Acme A"})
    assert r.status_code == 200, r.text
    s.email = email  # type: ignore
    return s


@pytest.fixture(scope="module")
def user_b():
    s = _client()
    email = f"test_user_b_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"email": email, "password": "Test1234!", "name": "User B", "company_name": "Acme B"})
    assert r.status_code == 200, r.text
    s.email = email  # type: ignore
    return s


# ------- Health -------
def test_root():
    r = requests.get(f"{API}/")
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


# ------- Auth -------
def test_admin_login_and_me(admin_session):
    r = admin_session.get(f"{API}/auth/me")
    assert r.status_code == 200
    data = r.json()
    assert data["email"] == ADMIN_EMAIL
    # Phase 2+ semantics: `role` is workspace role (owner), `account_role` is account-level
    assert data["role"] == "owner"
    assert data.get("account_role") == "admin"
    assert "_id" not in data
    assert "password_hash" not in data


def test_register_creates_user_and_brand(user_a):
    r = user_a.get(f"{API}/auth/me")
    assert r.status_code == 200
    assert r.json()["email"] == user_a.email  # type: ignore
    rb = user_a.get(f"{API}/brand")
    assert rb.status_code == 200
    bs = rb.json()
    assert bs["currency"] == "PGK"
    assert bs["company_name"] == "Acme A"
    assert "_id" not in bs and "user_id" not in bs


def test_logout_clears_cookies():
    s = _client()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200
    r2 = s.post(f"{API}/auth/logout")
    assert r2.status_code == 200
    # After logout, /me should fail (cookies cleared by server response)
    s2 = _client()
    r3 = s2.get(f"{API}/auth/me")
    assert r3.status_code == 401


def test_me_unauthenticated():
    r = requests.get(f"{API}/auth/me")
    assert r.status_code == 401


def test_brute_force_lockout():
    # Use a unique email per run to avoid cross-test state in login_attempts.
    # NOTE: lockout key is "{ip}:{email}". Ingress may rotate IPs, so we attempt
    # up to 12 calls and assert at least one 429 is observed.
    bad_email = f"bf_{uuid.uuid4().hex}@example.com"
    s = _client()
    statuses = []
    for _ in range(12):
        r = s.post(f"{API}/auth/login", json={"email": bad_email, "password": "wrong"})
        statuses.append(r.status_code)
    assert 429 in statuses, f"expected at least one 429 across attempts, got {statuses}"


# ------- Brand -------
def test_brand_update(user_a):
    payload = {"palette": {"primary": "#123456"}, "theme": "night", "currency": "USD"}
    r = user_a.put(f"{API}/brand", json=payload)
    assert r.status_code == 200
    bs = r.json()
    assert bs["theme"] == "night"
    assert bs["currency"] == "USD"
    assert bs["palette"]["primary"] == "#123456"
    # GET reflects update
    r2 = user_a.get(f"{API}/brand")
    assert r2.json()["theme"] == "night"


# ------- CRUD for all entities -------
@pytest.mark.parametrize("entity", ENTITIES)
def test_entity_crud(admin_session, entity):
    s = admin_session
    payload = {"name": f"TEST_{entity}_{uuid.uuid4().hex[:6]}", "amount": 100, "status": "open"}
    r = s.post(f"{API}/{entity}", json=payload)
    assert r.status_code == 200, f"{entity} create: {r.status_code} {r.text}"
    item = r.json()
    assert "id" in item
    assert "_id" not in item and "user_id" not in item
    item_id = item["id"]

    # GET list
    rl = s.get(f"{API}/{entity}")
    assert rl.status_code == 200
    items = rl.json()
    assert any(i["id"] == item_id for i in items)
    for i in items:
        assert "_id" not in i and "user_id" not in i

    # PUT
    rp = s.put(f"{API}/{entity}/{item_id}", json={"status": "closed"})
    assert rp.status_code == 200, rp.text
    assert rp.json()["status"] == "closed"

    # DELETE
    rd = s.delete(f"{API}/{entity}/{item_id}")
    assert rd.status_code == 200
    # Verify gone
    rl2 = s.get(f"{API}/{entity}")
    assert not any(i["id"] == item_id for i in rl2.json())


# ------- Multi-tenant isolation -------
def test_multitenant_isolation(user_a, user_b):
    # Create property as A
    r = user_a.post(f"{API}/properties", json={"name": "TEST_A_only", "city": "PortMoresby"})
    assert r.status_code == 200
    a_id = r.json()["id"]

    # B should not see A's property
    rb = user_b.get(f"{API}/properties")
    assert rb.status_code == 200
    assert not any(i["id"] == a_id for i in rb.json()), "tenant isolation breach"

    # B cannot update or delete A's property
    ru = user_b.put(f"{API}/properties/{a_id}", json={"name": "hacked"})
    assert ru.status_code == 404
    rd = user_b.delete(f"{API}/properties/{a_id}")
    assert rd.status_code == 404

    # A can still see and clean up
    user_a.delete(f"{API}/properties/{a_id}")


# ------- Dashboard -------
def test_dashboard_summary(admin_session):
    s = admin_session
    # Seed a property + unit
    p = s.post(f"{API}/properties", json={"name": "TEST_dash_prop"}).json()
    u = s.post(f"{API}/units", json={"property_id": p["id"], "tenancy_status": "Occupied", "monthly_rental": 500}).json()
    r = s.get(f"{API}/dashboard/summary")
    assert r.status_code == 200
    data = r.json()
    for k in ("properties", "units", "occupied", "vacant", "occupancy_rate", "rent_roll", "overdue", "open_jobs", "alerts"):
        assert k in data
    assert data["units"] >= 1
    assert data["occupied"] >= 1
    assert data["rent_roll"] >= 500
    # cleanup
    s.delete(f"{API}/units/{u['id']}")
    s.delete(f"{API}/properties/{p['id']}")


def test_dashboard_monthly(admin_session):
    s = admin_session
    month = "2026-01"
    rr = s.post(f"{API}/rental_register", json={"period": "2026-01-15", "amount_paid": 1500, "status": "paid"}).json()
    ex = s.post(f"{API}/expenses", json={"date": "2026-01-20", "amount": 200, "category": "TEST"}).json()
    r = s.get(f"{API}/dashboard/monthly-summary", params={"month": month})
    assert r.status_code == 200
    d = r.json()
    assert d["month"] == month
    assert d["income"] >= 1500
    assert d["outflow"] >= 200
    assert d["net"] == d["income"] - d["outflow"]
    s.delete(f"{API}/rental_register/{rr['id']}")
    s.delete(f"{API}/expenses/{ex['id']}")
