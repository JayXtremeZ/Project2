"""Object storage helper - uses AWS S3 or local file system as fallback.
Provides put/get helpers for document storage.
"""
import os
import logging
import json
from pathlib import Path

log = logging.getLogger("landlord.storage")

APP_NAME = os.environ.get("APP_NAME", "landlordos")

# Storage backend selection
STORAGE_TYPE = os.environ.get("STORAGE_TYPE", "s3").lower()  # "s3" or "local"

# AWS S3 setup (if STORAGE_TYPE == "s3")
if STORAGE_TYPE == "s3":
    try:
        import boto3
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=os.environ.get("AWS_ACCESS_KEY_ID"),
            aws_secret_access_key=os.environ.get("AWS_SECRET_ACCESS_KEY"),
            region_name=os.environ.get("AWS_REGION", "us-east-1"),
        )
        S3_BUCKET = os.environ.get("S3_BUCKET", "")
        log.info(f"S3 storage initialized - bucket: {S3_BUCKET}")
    except Exception as e:
        log.warning(f"S3 init failed, falling back to local storage: {e}")
        STORAGE_TYPE = "local"
        s3_client = None

# Local storage setup (fallback)
if STORAGE_TYPE == "local":
    LOCAL_STORAGE_DIR = Path(os.environ.get("LOCAL_STORAGE_DIR", "/tmp/landlord-storage"))
    LOCAL_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    log.info(f"Local storage initialized - dir: {LOCAL_STORAGE_DIR}")


def init_storage():
    """Initialize storage backend."""
    if STORAGE_TYPE == "s3":
        if not s3_client or not S3_BUCKET:
            log.error("S3 not properly configured (missing credentials or bucket)")
            return False
        try:
            s3_client.head_bucket(Bucket=S3_BUCKET)
            log.info("Object storage (S3) initialised")
            return True
        except Exception as e:
            log.error(f"S3 bucket check failed: {e}")
            return False
    else:
        # Local storage always ready
        log.info("Object storage (Local) initialised")
        return True


def put_object(path: str, data: bytes, content_type: str) -> dict:
    """Store an object (file)."""
    if not init_storage():
        raise RuntimeError("Storage not initialised")
    
    if STORAGE_TYPE == "s3":
        try:
            s3_client.put_object(
                Bucket=S3_BUCKET,
                Key=path,
                Body=data,
                ContentType=content_type,
            )
            return {"path": path, "size": len(data), "storage": "s3"}
        except Exception as e:
            log.error(f"S3 put failed: {e}")
            raise RuntimeError(f"S3 storage failed: {e}")
    else:
        # Local storage
        try:
            full_path = LOCAL_STORAGE_DIR / path
            full_path.parent.mkdir(parents=True, exist_ok=True)
            full_path.write_bytes(data)
            # Store metadata
            meta = {
                "size": len(data),
                "content_type": content_type,
                "storage": "local",
            }
            meta_path = full_path.with_suffix(full_path.suffix + ".meta")
            meta_path.write_text(json.dumps(meta))
            return {"path": path, "size": len(data), "storage": "local"}
        except Exception as e:
            log.error(f"Local storage put failed: {e}")
            raise RuntimeError(f"Local storage failed: {e}")


def get_object(path: str):
    """Retrieve an object (file)."""
    if not init_storage():
        raise RuntimeError("Storage not initialised")
    
    if STORAGE_TYPE == "s3":
        try:
            response = s3_client.get_object(Bucket=S3_BUCKET, Key=path)
            data = response["Body"].read()
            content_type = response.get("ContentType", "application/octet-stream")
            return data, content_type
        except Exception as e:
            log.error(f"S3 get failed: {e}")
            raise RuntimeError(f"S3 retrieval failed: {e}")
    else:
        # Local storage
        try:
            full_path = LOCAL_STORAGE_DIR / path
            if not full_path.exists():
                raise FileNotFoundError(f"File not found: {path}")
            data = full_path.read_bytes()
            # Try to get metadata
            meta_path = full_path.with_suffix(full_path.suffix + ".meta")
            content_type = "application/octet-stream"
            if meta_path.exists():
                try:
                    meta = json.loads(meta_path.read_text())
                    content_type = meta.get("content_type", content_type)
                except Exception:
                    pass
            return data, content_type
        except Exception as e:
            log.error(f"Local storage get failed: {e}")
            raise RuntimeError(f"Local storage retrieval failed: {e}")


MIME = {
    "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png",
    "gif": "image/gif", "webp": "image/webp", "pdf": "application/pdf",
    "json": "application/json", "csv": "text/csv", "txt": "text/plain",
}


def guess_mime(filename: str, fallback: str = "application/octet-stream") -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    return MIME.get(ext, fallback)
