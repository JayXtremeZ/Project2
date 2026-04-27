"""Google Drive helper — per-user OAuth + file listing & download."""
import os
import io
import logging
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional

log = logging.getLogger("landlord.drive")

DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive.readonly"]


def is_configured() -> bool:
    return bool(os.environ.get("GOOGLE_CLIENT_ID")) and bool(os.environ.get("GOOGLE_CLIENT_SECRET"))


def get_redirect_uri() -> str:
    explicit = os.environ.get("GOOGLE_DRIVE_REDIRECT_URI")
    if explicit:
        return explicit
    front = os.environ.get("FRONTEND_URL", "")
    if front:
        return front.rstrip("/") + "/api/drive/callback"
    return ""


def _client_config():
    return {
        "web": {
            "client_id": os.environ["GOOGLE_CLIENT_ID"],
            "client_secret": os.environ["GOOGLE_CLIENT_SECRET"],
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [get_redirect_uri()],
        }
    }


def make_auth_url(state: str) -> str:
    from google_auth_oauthlib.flow import Flow
    flow = Flow.from_client_config(_client_config(), scopes=DRIVE_SCOPES, redirect_uri=get_redirect_uri())
    url, _ = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
        state=state,
    )
    return url


def exchange_code(code: str) -> Dict[str, Any]:
    from google_auth_oauthlib.flow import Flow
    flow = Flow.from_client_config(_client_config(), scopes=None, redirect_uri=get_redirect_uri())
    flow.fetch_token(code=code)
    creds = flow.credentials
    return {
        "access_token": creds.token,
        "refresh_token": creds.refresh_token,
        "token_uri": creds.token_uri,
        "client_id": creds.client_id,
        "client_secret": creds.client_secret,
        "scopes": list(creds.scopes or []),
        "expiry": creds.expiry.isoformat() if creds.expiry else None,
    }


def _build_service(creds_doc: Dict[str, Any]):
    from google.oauth2.credentials import Credentials
    from google.auth.transport.requests import Request as GoogleRequest
    from googleapiclient.discovery import build
    creds = Credentials(
        token=creds_doc["access_token"],
        refresh_token=creds_doc.get("refresh_token"),
        token_uri=creds_doc["token_uri"],
        client_id=creds_doc["client_id"],
        client_secret=creds_doc["client_secret"],
        scopes=creds_doc.get("scopes") or DRIVE_SCOPES,
    )
    if creds.expired and creds.refresh_token:
        creds.refresh(GoogleRequest())
        creds_doc["access_token"] = creds.token
        creds_doc["expiry"] = creds.expiry.isoformat() if creds.expiry else None
    return build("drive", "v3", credentials=creds, cache_discovery=False), creds_doc


SUPPORTED_MIMES = (
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "text/plain",
    "application/vnd.google-apps.document",
)


def list_files(creds_doc: Dict[str, Any], q: Optional[str] = None) -> Dict[str, Any]:
    service, updated = _build_service(creds_doc)
    mime_filter = " or ".join([f"mimeType='{m}'" for m in SUPPORTED_MIMES])
    full_q = f"trashed = false and ({mime_filter})"
    if q:
        safe = q.replace("'", "")
        full_q += f" and name contains '{safe}'"
    res = (
        service.files()
        .list(
            q=full_q,
            pageSize=50,
            fields="files(id,name,mimeType,size,modifiedTime,iconLink,webViewLink)",
            orderBy="modifiedTime desc",
        )
        .execute()
    )
    return {"files": res.get("files", []), "creds": updated}


def download_file(creds_doc: Dict[str, Any], file_id: str) -> Dict[str, Any]:
    from googleapiclient.http import MediaIoBaseDownload
    service, updated = _build_service(creds_doc)
    meta = service.files().get(fileId=file_id, fields="id,name,mimeType,size").execute()
    mime = meta.get("mimeType", "")
    buf = io.BytesIO()
    if mime == "application/vnd.google-apps.document":
        # Export Google Doc to PDF
        request = service.files().export_media(fileId=file_id, mimeType="application/pdf")
        meta["mimeType"] = "application/pdf"
        if not meta.get("name", "").lower().endswith(".pdf"):
            meta["name"] = (meta.get("name") or "document") + ".pdf"
    else:
        request = service.files().get_media(fileId=file_id)
    downloader = MediaIoBaseDownload(buf, request)
    done = False
    while not done:
        _, done = downloader.next_chunk()
    return {"meta": meta, "content": buf.getvalue(), "creds": updated}
