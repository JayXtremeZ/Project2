from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any

import bcrypt
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File, Form, Header, Query
from fastapi.responses import JSONResponse, Response as FastResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

from services.storage import init_storage, put_object, get_object, guess_mime, APP_NAME
from services import document_ai
from services import google_drive

# ---------- Setup ----------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
ACCESS_TTL_MIN = 60 * 24  # 24h
REFRESH_TTL_DAYS = 7

app = FastAPI(title="Landlord SaaS")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("landlord")

# ---------- Helpers ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def hash_pw(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_pw(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False

def make_token(user_id: str, email: str, ttl_min: int, ttype: str = "access") -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "type": ttype,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ttl_min),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

def set_auth_cookies(resp: Response, user_id: str, email: str):
    access = make_token(user_id, email, ACCESS_TTL_MIN, "access")
    refresh = make_token(user_id, email, REFRESH_TTL_DAYS * 24 * 60, "refresh")
    resp.set_cookie("access_token", access, httponly=True, secure=True, samesite="none", max_age=ACCESS_TTL_MIN * 60, path="/")
    resp.set_cookie("refresh_token", refresh, httponly=True, secure=True, samesite="none", max_age=REFRESH_TTL_DAYS * 86400, path="/")
    return access

async def get_current_user(request: Request) -> dict:
    # Try JWT access_token cookie
    token = request.cookies.get("access_token")
    if token:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
            if payload.get("type") == "access":
                user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
                if user:
                    return user
        except jwt.InvalidTokenError:
            pass
    raise HTTPException(401, "Not authenticated")


async def resolve_workspace(user: dict, request: Request) -> tuple:
    """Returns (workspace_owner_id, role).
    If user passes X-Workspace-Id and is a member, scope to that workspace.
    Otherwise scope to user's own workspace (role=owner).
    """
    requested = request.headers.get("X-Workspace-Id")
    if requested and requested != user["id"]:
        m = await db.workspace_members.find_one(
            {"workspace_id": requested, "user_email": user["email"], "status": "active"},
            {"_id": 0},
        )
        if m:
            return requested, m.get("role", "viewer")
    return user["id"], "owner"


# ---------- Workspace Routing ----------
    """Returns (workspace_owner_id, role).
    If user passes X-Workspace-Id and is a member, scope to that workspace.
    Otherwise scope to user's own workspace (role=owner).
    """
    requested = request.headers.get("X-Workspace-Id")
    if requested and requested != user["id"]:
        m = await db.workspace_members.find_one(
            {"workspace_id": requested, "user_email": user["email"], "status": "active"},
            {"_id": 0},
        )
        if m:
            return requested, m.get("role", "viewer")
    return user["id"], "owner"


async def workspace_dep(request: Request, user: dict = Depends(get_current_user)):
    wid, role = await resolve_workspace(user, request)
    return {"user": user, "workspace_id": wid, "role": role}


def require_write(ctx):
    if ctx["role"] not in ("owner", "admin", "staff"):
        raise HTTPException(403, "Read-only access for this workspace")


def require_admin(ctx):
    if ctx["role"] not in ("owner", "admin"):
        raise HTTPException(403, "Admin access required")


def require_owner(ctx):
    if ctx["role"] != "owner":
        raise HTTPException(403, "Owner only")

# ---------- Models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str
    name: str
    company_name: Optional[str] = None

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    email: str
    name: str
    company_name: Optional[str] = None
    role: str = "user"
    created_at: str

class BrandSettings(BaseModel):
    company_name: str = "My Properties"
    short_name: str = "MyProps"
    legal_suffix: str = ""
    tagline: str = "Landlord operations, leasing, compliance, and finance."
    login_title: str = "My Properties"
    login_subtitle: str = "Administrator Access"
    login_message: str = "Sign in to manage your portfolio."
    dashboard_title: str = "Portfolio command centre"
    dashboard_subtitle: str = "Monitor occupancy, rent, utilities, maintenance, and compliance."
    support_email: str = ""
    support_phone: str = ""
    hero_banner_url: str = ""
    logo_url: str = ""
    currency: str = "PGK"
    visual_style: str = "modern"
    card_style: str = "soft"
    image_style: str = "rounded"
    theme: str = "day"
    palette: Dict[str, str] = Field(default_factory=lambda: {
        "primary": "#0A34D9",
        "primary_hover": "#0827A3",
        "accent": "#BC8C37",
        "success": "#10B981",
        "warning": "#F59E0B",
        "danger": "#EF4444",
    })

# Generic CRUD models — all entities use a flat dict-style payload
class EntityIn(BaseModel):
    data: Dict[str, Any]

# ---------- Auth Routes ----------
@api.post("/auth/register")
async def register(body: RegisterIn, response: Response):
    email = body.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    uid = str(uuid.uuid4())
    user_doc = {
        "id": uid,
        "email": email,
        "password_hash": hash_pw(body.password),
        "name": body.name,
        "company_name": body.company_name or body.name,
        "role": "user",
        "created_at": now_iso(),
    }
    await db.users.insert_one(user_doc)
    # default brand settings
    bs = BrandSettings(company_name=user_doc["company_name"]).model_dump()
    bs["user_id"] = uid
    bs["updated_at"] = now_iso()
    await db.brand_settings.insert_one(bs)
    set_auth_cookies(response, uid, email)
    user_doc.pop("password_hash", None)
    user_doc.pop("_id", None)
    return user_doc

@api.post("/auth/login")
async def login(body: LoginIn, request: Request, response: Response):
    email = body.email.lower().strip()
    ip = request.client.host if request.client else "unknown"
    ident = f"{ip}:{email}"
    # brute force check
    rec = await db.login_attempts.find_one({"identifier": ident})
    if rec and rec.get("count", 0) >= 5:
        locked_until = rec.get("locked_until")
        if locked_until and datetime.fromisoformat(locked_until) > datetime.now(timezone.utc):
            raise HTTPException(429, "Too many failed attempts. Try again later.")
    user = await db.users.find_one({"email": email})
    if not user or not verify_pw(body.password, user["password_hash"]):
        new_count = (rec.get("count", 0) if rec else 0) + 1
        update = {"count": new_count, "identifier": ident}
        if new_count >= 5:
            update["locked_until"] = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        await db.login_attempts.update_one({"identifier": ident}, {"$set": update}, upsert=True)
        raise HTTPException(401, "Invalid email or password")
    await db.login_attempts.delete_one({"identifier": ident})
    set_auth_cookies(response, user["id"], user["email"])
    user.pop("password_hash", None)
    user.pop("_id", None)
    return user

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(request: Request, user: dict = Depends(get_current_user)):
    wid, role = await resolve_workspace(user, request)
    user_out = dict(user)
    user_out["workspace_id"] = wid
    user_out["account_role"] = user.get("role", "user")
    user_out["role"] = role  # workspace role drives UI permissions
    return user_out

@api.post("/auth/refresh")
async def refresh(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(401, "No refresh token")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        if payload.get("type") != "refresh":
            raise HTTPException(401, "Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(401, "User not found")
        set_auth_cookies(response, user["id"], user["email"])
        return {"ok": True}
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid refresh token")

# ---------- Brand Settings ----------
@api.get("/brand")
async def get_brand(ctx: dict = Depends(workspace_dep)):
    bs = await db.brand_settings.find_one({"user_id": ctx["workspace_id"]}, {"_id": 0})
    if not bs:
        bs = BrandSettings(company_name=ctx["user"].get("company_name", "My Properties")).model_dump()
        bs["user_id"] = ctx["workspace_id"]
        bs["updated_at"] = now_iso()
        await db.brand_settings.insert_one(bs.copy())
    bs.pop("user_id", None)
    return bs

@api.put("/brand")
async def update_brand(payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
    require_admin(ctx)
    payload.pop("user_id", None)
    payload["updated_at"] = now_iso()
    await db.brand_settings.update_one(
        {"user_id": ctx["workspace_id"]},
        {"$set": payload},
        upsert=True,
    )
    bs = await db.brand_settings.find_one({"user_id": ctx["workspace_id"]}, {"_id": 0, "user_id": 0})
    return bs

# ---------- Generic CRUD factory ----------
ENTITY_COLLECTIONS = [
    "properties",
    "units",
    "tenants",
    "rental_register",
    "maintenance",
    "insurance",
    "valuation",
    "water",
    "landrates",
    "garbage",
    "expenses",
    "invoices",
]

def make_crud(name: str):
    coll = name

    @api.get(f"/{coll}")
    async def list_items(ctx: dict = Depends(workspace_dep)):
        items = await db[coll].find({"user_id": ctx["workspace_id"]}, {"_id": 0, "user_id": 0}).to_list(5000)
        return items

    @api.post(f"/{coll}")
    async def create_item(payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
        require_write(ctx)
        doc = dict(payload)
        doc["id"] = str(uuid.uuid4())
        doc["user_id"] = ctx["workspace_id"]
        doc["created_at"] = now_iso()
        doc["updated_at"] = now_iso()
        await db[coll].insert_one(doc.copy())
        doc.pop("user_id", None)
        doc.pop("_id", None)
        return doc

    @api.put(f"/{coll}/{{item_id}}")
    async def update_item(item_id: str, payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
        require_write(ctx)
        payload.pop("id", None)
        payload.pop("user_id", None)
        payload["updated_at"] = now_iso()
        res = await db[coll].update_one({"id": item_id, "user_id": ctx["workspace_id"]}, {"$set": payload})
        if res.matched_count == 0:
            raise HTTPException(404, "Not found")
        item = await db[coll].find_one({"id": item_id, "user_id": ctx["workspace_id"]}, {"_id": 0, "user_id": 0})
        return item

    @api.delete(f"/{coll}/{{item_id}}")
    async def delete_item(item_id: str, ctx: dict = Depends(workspace_dep)):
        require_write(ctx)
        res = await db[coll].delete_one({"id": item_id, "user_id": ctx["workspace_id"]})
        if res.deleted_count == 0:
            raise HTTPException(404, "Not found")
        return {"ok": True}

for _e in ENTITY_COLLECTIONS:
    make_crud(_e)

# ---------- Dashboard / Summary ----------
def _to_float(v):
    try:
        return float(v or 0)
    except Exception:
        return 0.0

@api.get("/dashboard/summary")
async def dashboard_summary(ctx: dict = Depends(workspace_dep)):
    uid = ctx["workspace_id"]
    props = await db.properties.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    units = await db.units.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    tenants = await db.tenants.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    rent = await db.rental_register.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    maint = await db.maintenance.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    expenses = await db.expenses.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)

    total_units = len(units)
    occupied = sum(1 for u in units if (u.get("tenancy_status") or "").lower() == "occupied")
    vacant = total_units - occupied
    occupancy_rate = round((occupied / total_units * 100) if total_units else 0, 1)
    rent_roll = sum(_to_float(u.get("monthly_rental")) for u in units)
    overdue = sum(1 for r in rent if (r.get("status") or "").lower() == "outstanding")
    open_jobs = sum(1 for m in maint if (m.get("status") or "").lower() == "open")

    return {
        "properties": len(props),
        "units": total_units,
        "occupied": occupied,
        "vacant": vacant,
        "occupancy_rate": occupancy_rate,
        "rent_roll": rent_roll,
        "overdue": overdue,
        "open_jobs": open_jobs,
        "tenants_total": len(tenants),
        "expenses_count": len(expenses),
        "alerts": overdue + open_jobs,
    }

@api.get("/dashboard/monthly-summary")
async def monthly_summary(month: str, ctx: dict = Depends(workspace_dep)):
    """month is 'YYYY-MM'"""
    uid = ctx["workspace_id"]
    rent = await db.rental_register.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    expenses = await db.expenses.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    rent_in = [r for r in rent if (r.get("period") or "").startswith(month)]
    exp_in = [e for e in expenses if (e.get("date") or "").startswith(month)]
    income = sum(_to_float(r.get("amount_paid") or r.get("rental_amount")) for r in rent_in)
    outflow = sum(_to_float(e.get("amount")) for e in exp_in)
    return {
        "month": month,
        "income": income,
        "outflow": outflow,
        "net": income - outflow,
        "rent_records": len(rent_in),
        "expense_records": len(exp_in),
    }

# ---------- Members / RBAC ----------
@api.get("/members")
async def list_members(ctx: dict = Depends(workspace_dep)):
    require_admin(ctx)
    rows = await db.workspace_members.find({"workspace_id": ctx["workspace_id"]}, {"_id": 0}).to_list(500)
    return rows

@api.post("/members")
async def add_member(payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
    require_admin(ctx)
    email = (payload.get("email") or "").lower().strip()
    role = payload.get("role") or "viewer"
    if role not in ("admin", "staff", "viewer"):
        raise HTTPException(400, "Invalid role")
    if not email:
        raise HTTPException(400, "email required")
    existing = await db.workspace_members.find_one({"workspace_id": ctx["workspace_id"], "user_email": email})
    if existing:
        raise HTTPException(400, "Already invited")
    doc = {
        "id": str(uuid.uuid4()),
        "workspace_id": ctx["workspace_id"],
        "user_email": email,
        "role": role,
        "status": "active",
        "invited_by": ctx["user"]["id"],
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.workspace_members.insert_one(doc.copy())
    doc.pop("_id", None)
    return doc

@api.put("/members/{member_id}")
async def update_member(member_id: str, payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
    require_admin(ctx)
    role = payload.get("role")
    if role not in ("admin", "staff", "viewer"):
        raise HTTPException(400, "Invalid role")
    res = await db.workspace_members.update_one(
        {"id": member_id, "workspace_id": ctx["workspace_id"]},
        {"$set": {"role": role, "updated_at": now_iso()}},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Member not found")
    m = await db.workspace_members.find_one({"id": member_id}, {"_id": 0})
    return m

@api.delete("/members/{member_id}")
async def remove_member(member_id: str, ctx: dict = Depends(workspace_dep)):
    require_admin(ctx)
    res = await db.workspace_members.delete_one({"id": member_id, "workspace_id": ctx["workspace_id"]})
    if res.deleted_count == 0:
        raise HTTPException(404, "Member not found")
    return {"ok": True}

@api.get("/workspaces")
async def my_workspaces(user: dict = Depends(get_current_user)):
    """Returns the list of workspaces this user can access (own + memberships)."""
    own = {"workspace_id": user["id"], "name": user.get("company_name") or user.get("name"), "role": "owner"}
    memberships = await db.workspace_members.find(
        {"user_email": user["email"], "status": "active"}, {"_id": 0}
    ).to_list(500)
    extras = []
    for m in memberships:
        owner = await db.users.find_one({"id": m["workspace_id"]}, {"_id": 0, "password_hash": 0})
        if owner:
            extras.append({
                "workspace_id": m["workspace_id"],
                "name": owner.get("company_name") or owner.get("name"),
                "role": m["role"],
            })
    return [own] + extras


# ---------- Documents (upload + AI classify) ----------
@api.post("/documents/upload")
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    classify: bool = Query(True),
    ctx: dict = Depends(workspace_dep),
):
    require_write(ctx)
    content = await file.read()
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(413, "File too large (15MB max)")
    ext = (file.filename or "file").rsplit(".", 1)[-1].lower()
    storage_path = f"{APP_NAME}/uploads/{ctx['workspace_id']}/{uuid.uuid4()}.{ext}"
    content_type = file.content_type or guess_mime(file.filename or "")
    try:
        result = put_object(storage_path, content, content_type)
        path = result.get("path", storage_path)
    except Exception as e:
        log.error(f"Upload failed: {e}")
        raise HTTPException(500, f"Storage upload failed: {e}")
    # AI extract + classify
    extracted_text = ""
    classification = None
    if classify:
        try:
            extracted_text = document_ai.extract_text(file.filename or "", content)
            classification = await document_ai.classify(extracted_text, file.filename or "")
        except Exception as e:
            log.warning(f"Classification failed: {e}")
    doc_id = str(uuid.uuid4())
    auto_link = await _auto_link_document(ctx["workspace_id"], classification or {})
    doc = {
        "id": doc_id,
        "user_id": ctx["workspace_id"],
        "uploader_id": ctx["user"]["id"],
        "filename": file.filename,
        "storage_path": path,
        "content_type": content_type,
        "size": len(content),
        "extracted_text": extracted_text[:8000] if extracted_text else "",
        "classification": (classification or {}).get("classification") or "Unknown",
        "confidence": (classification or {}).get("confidence") or 0,
        "fields": (classification or {}).get("fields") or {},
        "summary": (classification or {}).get("summary") or "",
        "linked_entity_type": auto_link.get("entity_type"),
        "linked_entity_id": auto_link.get("entity_id"),
        "linked_entity_name": auto_link.get("entity_name"),
        "source": "upload",
        "is_deleted": False,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.documents.insert_one(doc.copy())
    await _emit_notification(
        ctx["workspace_id"],
        "document.uploaded",
        f"{doc['classification']}: {file.filename}",
        f"Auto-classified as {doc['classification']}" + (f", linked to {auto_link.get('entity_name')}" if auto_link.get("entity_name") else ""),
        {"document_id": doc_id, "linked": auto_link},
    )
    doc.pop("user_id", None)
    doc.pop("_id", None)
    return doc

@api.post("/documents/classify")
async def classify_text(payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
    """Stateless classification API — useful for the future offline desktop client."""
    text = payload.get("text") or ""
    filename = payload.get("filename") or ""
    result = await document_ai.classify(text, filename)
    return result

@api.get("/documents")
async def list_documents(ctx: dict = Depends(workspace_dep)):
    rows = await db.documents.find(
        {"user_id": ctx["workspace_id"], "is_deleted": False},
        {"_id": 0, "user_id": 0, "extracted_text": 0},
    ).to_list(2000)
    return rows

@api.get("/documents/{doc_id}")
async def get_document(doc_id: str, ctx: dict = Depends(workspace_dep)):
    d = await db.documents.find_one(
        {"id": doc_id, "user_id": ctx["workspace_id"]},
        {"_id": 0, "user_id": 0},
    )
    if not d:
        raise HTTPException(404, "Document not found")
    return d

@api.put("/documents/{doc_id}")
async def update_document(doc_id: str, payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
    require_write(ctx)
    payload.pop("id", None)
    payload.pop("user_id", None)
    payload.pop("storage_path", None)
    payload["updated_at"] = now_iso()
    res = await db.documents.update_one(
        {"id": doc_id, "user_id": ctx["workspace_id"]}, {"$set": payload}
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    d = await db.documents.find_one({"id": doc_id, "user_id": ctx["workspace_id"]}, {"_id": 0, "user_id": 0})
    return d

@api.delete("/documents/{doc_id}")
async def delete_document(doc_id: str, ctx: dict = Depends(workspace_dep)):
    require_write(ctx)
    res = await db.documents.update_one(
        {"id": doc_id, "user_id": ctx["workspace_id"]},
        {"$set": {"is_deleted": True, "updated_at": now_iso()}},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}

@api.get("/documents/{doc_id}/download")
async def download_document(doc_id: str, ctx: dict = Depends(workspace_dep)):
    d = await db.documents.find_one({"id": doc_id, "user_id": ctx["workspace_id"], "is_deleted": False}, {"_id": 0})
    if not d:
        raise HTTPException(404, "Document not found")
    try:
        data, ct = get_object(d["storage_path"])
    except Exception as e:
        raise HTTPException(500, f"Storage error: {e}")
    return FastResponse(content=data, media_type=d.get("content_type") or ct)


# ---------- Analytics ----------
def _month_key(s: str) -> str:
    if not s:
        return ""
    return (s or "")[:7]

@api.get("/analytics/overview")
async def analytics_overview(months: int = 6, ctx: dict = Depends(workspace_dep)):
    uid = ctx["workspace_id"]
    rent = await db.rental_register.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    exp = await db.expenses.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    units = await db.units.find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(5000)
    # build last N months
    today = datetime.now(timezone.utc).date().replace(day=1)
    keys = []
    cur = today
    for _ in range(months):
        keys.append(cur.strftime("%Y-%m"))
        cur = (cur - timedelta(days=1)).replace(day=1)
    keys = list(reversed(keys))
    income_by = {k: 0.0 for k in keys}
    outflow_by = {k: 0.0 for k in keys}
    for r in rent:
        k = _month_key(r.get("period") or r.get("due_date"))
        if k in income_by:
            income_by[k] += _to_float(r.get("amount_paid") or r.get("rental_amount"))
    for e in exp:
        k = _month_key(e.get("date"))
        if k in outflow_by:
            outflow_by[k] += _to_float(e.get("amount"))
    trends = [
        {"month": k, "income": round(income_by[k], 2), "outflow": round(outflow_by[k], 2),
         "net": round(income_by[k] - outflow_by[k], 2)} for k in keys
    ]
    # Expense category mix
    cats = {}
    for e in exp:
        c = e.get("category") or "Uncategorised"
        cats[c] = cats.get(c, 0) + _to_float(e.get("amount"))
    cat_mix = [{"category": c, "amount": round(v, 2)} for c, v in sorted(cats.items(), key=lambda x: -x[1])]
    # Occupancy
    total_units = len(units)
    occupied = sum(1 for u in units if (u.get("tenancy_status") or "").lower() == "occupied")
    return {
        "trends": trends,
        "expense_mix": cat_mix,
        "occupancy": {
            "total": total_units,
            "occupied": occupied,
            "vacant": total_units - occupied,
            "rate": round((occupied / total_units * 100) if total_units else 0, 1),
        },
    }


# ---------- Export (sync-friendly) ----------
@api.get("/export/all")
async def export_all(ctx: dict = Depends(workspace_dep)):
    uid = ctx["workspace_id"]
    out = {
        "exported_at": now_iso(),
        "workspace_id": uid,
        "version": 1,
    }
    for c in ENTITY_COLLECTIONS:
        out[c] = await db[c].find({"user_id": uid}, {"_id": 0, "user_id": 0}).to_list(10000)
    out["documents"] = await db.documents.find(
        {"user_id": uid, "is_deleted": False}, {"_id": 0, "user_id": 0, "extracted_text": 0}
    ).to_list(5000)
    bs = await db.brand_settings.find_one({"user_id": uid}, {"_id": 0, "user_id": 0})
    out["brand_settings"] = bs or {}
    return out



# ---------- Auto-link helper for document classification ----------
async def _auto_link_document(workspace_id: str, classification: dict) -> dict:
    """Try to attach an uploaded document to an existing tenant/property."""
    if not classification:
        return {}
    cls = (classification.get("classification") or "").lower()
    fields = classification.get("fields") or {}
    party = (fields.get("party_name") or "").strip().lower()
    prop_id = fields.get("property_id") or ""
    tenant_id = fields.get("tenant_id") or ""

    if tenant_id:
        t = await db.tenants.find_one({"user_id": workspace_id, "tenant_id": tenant_id}, {"_id": 0})
        if t:
            return {"entity_type": "tenant", "entity_id": t.get("id"), "entity_name": t.get("full_name") or tenant_id}
    if prop_id:
        p = await db.properties.find_one({"user_id": workspace_id, "property_id": prop_id}, {"_id": 0})
        if p:
            return {"entity_type": "property", "entity_id": p.get("id"), "entity_name": p.get("name") or prop_id}

    if cls in ("receipt", "invoice", "tenant info") and party:
        tenants = await db.tenants.find({"user_id": workspace_id}, {"_id": 0}).to_list(2000)
        for t in tenants:
            full = (t.get("full_name") or "").lower()
            if full and (full == party or party in full or full in party):
                return {"entity_type": "tenant", "entity_id": t.get("id"), "entity_name": t.get("full_name")}

    if cls == "property info":
        props = await db.properties.find({"user_id": workspace_id}, {"_id": 0}).to_list(2000)
        for p in props:
            name = (p.get("name") or "").lower()
            if name and party and (name == party or party in name or name in party):
                return {"entity_type": "property", "entity_id": p.get("id"), "entity_name": p.get("name")}
    return {}


# ---------- Notifications ----------
async def _emit_notification(workspace_id: str, kind: str, title: str, body: str = "", meta: dict = None):
    n = {
        "id": str(uuid.uuid4()),
        "workspace_id": workspace_id,
        "kind": kind,
        "title": title,
        "body": body,
        "meta": meta or {},
        "read": False,
        "created_at": now_iso(),
    }
    try:
        await db.notifications.insert_one(n.copy())
    except Exception as e:
        log.warning(f"notification insert failed: {e}")
    return n


@api.get("/notifications")
async def list_notifications(unread_only: bool = False, ctx: dict = Depends(workspace_dep)):
    q = {"workspace_id": ctx["workspace_id"]}
    if unread_only:
        q["read"] = False
    rows = await db.notifications.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return rows


@api.get("/notifications/unread-count")
async def unread_count(ctx: dict = Depends(workspace_dep)):
    n = await db.notifications.count_documents({"workspace_id": ctx["workspace_id"], "read": False})
    return {"count": n}


@api.post("/notifications/{nid}/read")
async def mark_read(nid: str, ctx: dict = Depends(workspace_dep)):
    res = await db.notifications.update_one(
        {"id": nid, "workspace_id": ctx["workspace_id"]},
        {"$set": {"read": True, "updated_at": now_iso()}},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@api.post("/notifications/mark-all-read")
async def mark_all_read(ctx: dict = Depends(workspace_dep)):
    await db.notifications.update_many(
        {"workspace_id": ctx["workspace_id"], "read": False},
        {"$set": {"read": True, "updated_at": now_iso()}},
    )
    return {"ok": True}


@api.delete("/notifications/{nid}")
async def remove_notification(nid: str, ctx: dict = Depends(workspace_dep)):
    res = await db.notifications.delete_one({"id": nid, "workspace_id": ctx["workspace_id"]})
    if res.deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@api.post("/notifications/scan-rent-due")
async def scan_rent_due(ctx: dict = Depends(workspace_dep)):
    """Generate notifications for overdue + upcoming rent. Idempotent per (record, due_date)."""
    require_write(ctx)
    today = datetime.now(timezone.utc).date()
    soon = today + timedelta(days=7)
    rent = await db.rental_register.find({"user_id": ctx["workspace_id"]}, {"_id": 0}).to_list(5000)
    created = 0
    for r in rent:
        status = (r.get("status") or "").lower()
        due_str = r.get("due_date") or ""
        if not due_str:
            continue
        try:
            due = datetime.fromisoformat(due_str[:10]).date()
        except Exception:
            continue
        kind = None
        title = None
        body = None
        if status not in ("paid",) and due < today:
            kind = "rent.overdue"
            title = f"Rent overdue: {r.get('tenant_name') or r.get('tenant_id') or ''}"
            body = f"Due {due_str}"
        elif status not in ("paid",) and today <= due <= soon:
            kind = "rent.due_soon"
            title = f"Rent due soon: {r.get('tenant_name') or r.get('tenant_id') or ''}"
            body = f"Due {due_str}"
        if kind:
            existing = await db.notifications.find_one({
                "workspace_id": ctx["workspace_id"],
                "kind": kind,
                "meta.record_id": r.get("id"),
                "meta.due_date": due_str,
            })
            if not existing:
                await _emit_notification(
                    ctx["workspace_id"], kind, title, body,
                    {"record_id": r.get("id"), "due_date": due_str, "amount": r.get("rental_amount")},
                )
                created += 1
    return {"created": created}


# ---------- Google Drive ----------
@api.get("/drive/status")
async def drive_status(ctx: dict = Depends(workspace_dep)):
    configured = google_drive.is_configured()
    creds = await db.drive_credentials.find_one(
        {"user_id": ctx["user"]["id"]}, {"_id": 0, "client_secret": 0, "access_token": 0, "refresh_token": 0}
    )
    return {
        "configured": configured,
        "redirect_uri": google_drive.get_redirect_uri(),
        "connected": bool(creds),
        "connected_at": (creds or {}).get("updated_at"),
    }


@api.get("/drive/connect")
async def drive_connect(ctx: dict = Depends(workspace_dep)):
    require_write(ctx)
    if not google_drive.is_configured():
        raise HTTPException(400, "Google Drive is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend .env.")
    state = ctx["user"]["id"]
    try:
        url = google_drive.make_auth_url(state)
    except Exception as e:
        log.error(f"drive auth url: {e}")
        raise HTTPException(500, f"Failed to start OAuth: {e}")
    return {"authorization_url": url}


@api.get("/drive/callback")
async def drive_callback(request: Request, code: str = Query(...), state: str = Query(...)):
    if not google_drive.is_configured():
        raise HTTPException(400, "Drive not configured")
    try:
        tokens = google_drive.exchange_code(code)
    except Exception as e:
        log.error(f"drive callback exchange: {e}")
        raise HTTPException(400, f"OAuth exchange failed: {e}")
    user_id = state
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(400, "Unknown user state")
    tokens["user_id"] = user_id
    tokens["updated_at"] = now_iso()
    await db.drive_credentials.update_one({"user_id": user_id}, {"$set": tokens}, upsert=True)
    front = os.environ.get("FRONTEND_URL", "")
    if front:
        from fastapi.responses import RedirectResponse
        return RedirectResponse(f"{front.rstrip('/')}/app/settings?drive=connected")
    return {"ok": True}


@api.post("/drive/disconnect")
async def drive_disconnect(ctx: dict = Depends(workspace_dep)):
    require_write(ctx)
    await db.drive_credentials.delete_one({"user_id": ctx["user"]["id"]})
    return {"ok": True}


@api.get("/drive/files")
async def drive_files(q: Optional[str] = None, ctx: dict = Depends(workspace_dep)):
    creds = await db.drive_credentials.find_one({"user_id": ctx["user"]["id"]}, {"_id": 0})
    if not creds:
        raise HTTPException(400, "Google Drive not connected")
    try:
        out = google_drive.list_files(creds, q=q)
    except Exception as e:
        log.error(f"drive list: {e}")
        raise HTTPException(502, f"Drive error: {e}")
    if out.get("creds"):
        await db.drive_credentials.update_one({"user_id": ctx["user"]["id"]}, {"$set": out["creds"]})
    return {"files": out["files"]}


@api.post("/drive/import/{file_id}")
async def drive_import(file_id: str, classify: bool = Query(True), ctx: dict = Depends(workspace_dep)):
    """Download a Drive file, store in object storage as a Document, optionally classify + auto-link."""
    require_write(ctx)
    creds = await db.drive_credentials.find_one({"user_id": ctx["user"]["id"]}, {"_id": 0})
    if not creds:
        raise HTTPException(400, "Google Drive not connected")
    try:
        out = google_drive.download_file(creds, file_id)
    except Exception as e:
        log.error(f"drive download: {e}")
        raise HTTPException(502, f"Drive download error: {e}")
    meta = out["meta"]
    content = out["content"]
    if out.get("creds"):
        await db.drive_credentials.update_one({"user_id": ctx["user"]["id"]}, {"$set": out["creds"]})
    name = meta.get("name") or "drive-file"
    content_type = meta.get("mimeType") or guess_mime(name)
    ext = (name.rsplit(".", 1)[-1] or "bin").lower()
    storage_path = f"{APP_NAME}/uploads/{ctx['workspace_id']}/{uuid.uuid4()}.{ext}"
    try:
        result = put_object(storage_path, content, content_type)
        path = result.get("path", storage_path)
    except Exception as e:
        raise HTTPException(500, f"Storage upload failed: {e}")
    extracted = ""
    classification = None
    if classify:
        try:
            extracted = document_ai.extract_text(name, content)
            classification = await document_ai.classify(extracted, name)
        except Exception as e:
            log.warning(f"classify failed (drive): {e}")
    auto_link = await _auto_link_document(ctx["workspace_id"], classification or {})
    doc_id = str(uuid.uuid4())
    doc = {
        "id": doc_id,
        "user_id": ctx["workspace_id"],
        "uploader_id": ctx["user"]["id"],
        "filename": name,
        "storage_path": path,
        "content_type": content_type,
        "size": len(content),
        "extracted_text": extracted[:8000] if extracted else "",
        "classification": (classification or {}).get("classification") or "Unknown",
        "confidence": (classification or {}).get("confidence") or 0,
        "fields": (classification or {}).get("fields") or {},
        "summary": (classification or {}).get("summary") or "",
        "linked_entity_type": auto_link.get("entity_type"),
        "linked_entity_id": auto_link.get("entity_id"),
        "linked_entity_name": auto_link.get("entity_name"),
        "source": "google_drive",
        "drive_file_id": file_id,
        "is_deleted": False,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.documents.insert_one(doc.copy())
    await _emit_notification(
        ctx["workspace_id"], "document.imported",
        f"Imported from Drive: {name}",
        f"Auto-classified as {doc['classification']}",
        {"document_id": doc_id, "source": "drive"},
    )
    doc.pop("user_id", None)
    doc.pop("_id", None)
    return doc


# ---------- Sync API (for future offline-first desktop client) ----------
SYNC_COLLECTIONS = ENTITY_COLLECTIONS + ["documents"]


@api.get("/sync/pull")
async def sync_pull(since: Optional[str] = None, ctx: dict = Depends(workspace_dep)):
    """Returns records with updated_at > since for each collection. `since` must be ISO 8601."""
    out = {"server_time": now_iso(), "workspace_id": ctx["workspace_id"], "since": since, "collections": {}}
    for coll in SYNC_COLLECTIONS:
        q = {"user_id": ctx["workspace_id"]}
        if since:
            q["updated_at"] = {"$gt": since}
        proj = {"_id": 0, "user_id": 0}
        if coll == "documents":
            proj["extracted_text"] = 0
        rows = await db[coll].find(q, proj).to_list(20000)
        out["collections"][coll] = rows
    return out


@api.post("/sync/push")
async def sync_push(payload: Dict[str, Any], ctx: dict = Depends(workspace_dep)):
    """Last-write-wins by updated_at. Body: {collections: {<name>: [records]}}"""
    require_write(ctx)
    cols = (payload or {}).get("collections") or {}
    summary = {"applied": {}, "skipped": {}, "rejected": []}
    for coll, rows in cols.items():
        if coll not in SYNC_COLLECTIONS:
            summary["rejected"].append(coll)
            continue
        applied = 0
        skipped = 0
        for rec in rows or []:
            rid = rec.get("id")
            if not rid:
                continue
            rec_clean = dict(rec)
            rec_clean.pop("_id", None)
            rec_clean["user_id"] = ctx["workspace_id"]
            rec_clean.setdefault("created_at", now_iso())
            rec_clean["updated_at"] = rec_clean.get("updated_at") or now_iso()
            existing = await db[coll].find_one({"id": rid, "user_id": ctx["workspace_id"]}, {"_id": 0})
            if existing and (existing.get("updated_at") or "") >= rec_clean["updated_at"]:
                skipped += 1
                continue
            await db[coll].update_one({"id": rid, "user_id": ctx["workspace_id"]}, {"$set": rec_clean}, upsert=True)
            applied += 1
        summary["applied"][coll] = applied
        summary["skipped"][coll] = skipped
    summary["server_time"] = now_iso()
    return summary


# ---------- Health ----------
@api.get("/")
async def root():
    return {"app": "Landlord SaaS", "status": "ok"}

# ---------- Startup ----------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.login_attempts.create_index("identifier", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.workspace_members.create_index([("workspace_id", 1), ("user_email", 1)], unique=True)
    await db.documents.create_index("user_id")
    await db.notifications.create_index([("workspace_id", 1), ("created_at", -1)])
    await db.drive_credentials.create_index("user_id", unique=True)
    for c in ENTITY_COLLECTIONS + ["brand_settings"]:
        await db[c].create_index("user_id")

    # init object storage (best-effort)
    try:
        init_storage()
    except Exception as e:
        log.warning(f"Storage init deferred: {e}")

    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@landlord.local")
    admin_pw = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": uid,
            "email": admin_email,
            "password_hash": hash_pw(admin_pw),
            "name": "System Administrator",
            "company_name": "Demo Properties Ltd",
            "role": "admin",
            "created_at": now_iso(),
        })
        bs = BrandSettings(company_name="Demo Properties Ltd").model_dump()
        bs["user_id"] = uid
        bs["updated_at"] = now_iso()
        await db.brand_settings.insert_one(bs)
    elif not verify_pw(admin_pw, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_pw(admin_pw)}})
    log.info("Startup complete")

@app.on_event("shutdown")
async def shutdown():
    client.close()

# ---------- Mount ----------
app.include_router(api)

_cors_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)
