"""Document AI: text extraction + Claude classification."""
import io
import os
import json
import re
import logging
from typing import Dict, Any

log = logging.getLogger("landlord.docai")

CATEGORIES = ["Receipt", "Invoice", "Tenant Info", "Property Info", "Maintenance", "Unknown"]


def extract_text(filename: str, content: bytes) -> str:
    """Best-effort text extraction. PDF/text only for v1."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext == "txt":
        try:
            return content.decode("utf-8", errors="ignore")
        except Exception:
            return ""
    if ext == "pdf":
        try:
            from pypdf import PdfReader
            r = PdfReader(io.BytesIO(content))
            parts = []
            for p in r.pages[:10]:
                try:
                    parts.append(p.extract_text() or "")
                except Exception:
                    pass
            return "\n".join(parts)
        except Exception as e:
            log.warning(f"PDF extract failed: {e}")
            return ""
    return ""


SYSTEM = """You are a document classifier and structured-data extractor for a landlord management system.

Given a document's filename and raw text, classify it into ONE of:
- "Receipt"
- "Invoice"
- "Tenant Info"
- "Property Info"
- "Maintenance"
- "Unknown"

Then extract structured fields when present:
- party_name (tenant or vendor name)
- date (YYYY-MM-DD if possible)
- amount (number, no currency symbol)
- currency (string code if visible)
- address
- property_id, unit_id, tenant_id (only if explicitly present)
- description (short)

Return ONLY valid JSON with this exact shape, no markdown, no commentary:
{
  "classification": "Receipt" | "Invoice" | "Tenant Info" | "Property Info" | "Maintenance" | "Unknown",
  "confidence": 0.0-1.0,
  "fields": {
    "party_name": "...",
    "date": "...",
    "amount": 0.0,
    "currency": "...",
    "address": "...",
    "property_id": "...",
    "unit_id": "...",
    "tenant_id": "...",
    "description": "..."
  },
  "summary": "one-line summary"
}
Use empty string or null for unknown values. Do not invent data."""


def _rule_based_fallback(text: str, filename: str) -> Dict[str, Any]:
    t = (text + " " + filename).lower()
    classification = "Unknown"
    if any(w in t for w in ["receipt", "received", "paid", "payment received"]):
        classification = "Receipt"
    elif any(w in t for w in ["invoice", "bill to", "amount due"]):
        classification = "Invoice"
    elif any(w in t for w in ["tenant", "lease", "tenancy"]):
        classification = "Tenant Info"
    elif any(w in t for w in ["property", "address", "title ref"]):
        classification = "Property Info"
    elif any(w in t for w in ["repair", "maintenance", "fault"]):
        classification = "Maintenance"
    amt = None
    m = re.search(r"(?:pgk|usd|\$|k)\s*([0-9]+(?:[.,][0-9]{2})?)", t)
    if m:
        try:
            amt = float(m.group(1).replace(",", ""))
        except Exception:
            amt = None
    date = None
    m = re.search(r"(\d{4}-\d{2}-\d{2})", text)
    if m:
        date = m.group(1)
    return {
        "classification": classification,
        "confidence": 0.55,
        "fields": {
            "party_name": "",
            "date": date or "",
            "amount": amt or 0,
            "currency": "PGK" if "pgk" in t or "k" in t else "",
            "address": "",
            "property_id": "",
            "unit_id": "",
            "tenant_id": "",
            "description": (text[:120] if text else filename),
        },
        "summary": f"Auto-classified as {classification} (rule-based)",
    }


async def classify(text: str, filename: str = "") -> Dict[str, Any]:
    text = (text or "").strip()
    snippet = text[:6000]
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key or not snippet:
        return _rule_based_fallback(text, filename)
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=api_key,
            session_id=f"docai-{filename or 'unknown'}",
            system_message=SYSTEM,
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        msg = UserMessage(text=f"FILENAME: {filename}\n\nDOCUMENT TEXT:\n{snippet}\n\nReturn JSON only.")
        resp = await chat.send_message(msg)
        # Try to find JSON in response
        s = (resp or "").strip()
        if s.startswith("```"):
            s = re.sub(r"^```(?:json)?\s*|\s*```$", "", s, flags=re.S)
        data = json.loads(s)
        # Validate / coerce
        cls = data.get("classification") or "Unknown"
        if cls not in CATEGORIES:
            cls = "Unknown"
        return {
            "classification": cls,
            "confidence": float(data.get("confidence") or 0.7),
            "fields": data.get("fields") or {},
            "summary": data.get("summary") or "",
        }
    except Exception as e:
        log.warning(f"Claude classify failed, fallback: {e}")
        return _rule_based_fallback(text, filename)
