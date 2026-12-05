from __future__ import annotations
"""Privacy-preserving object storage service for journal media attachments.

Supports local filesystem storage (Docker/dev) and S3-compatible object storage
(Cloudflare R2, AWS S3). Strips EXIF metadata from uploaded images by default.
"""

import io
import logging
import pathlib
import uuid
from typing import Tuple

from PIL import Image, ImageOps
from config import get_settings

logger = logging.getLogger(__name__)

ALLOWED_IMAGE_MIME_TYPES = {
    "image/jpeg": ("JPEG", ".jpg"),
    "image/png": ("PNG", ".png"),
    "image/webp": ("WEBP", ".webp"),
}


def sanitize_image_bytes(raw_bytes: bytes, content_type: str | None) -> Tuple[bytes, str, str]:
    """Validate an uploaded image and strip EXIF/GPS metadata via Pillow re-encoding.

    Returns (sanitized_bytes, mime_type, extension).
    """
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            normalized = ImageOps.exif_transpose(img)
            # Strip metadata by copying pixel data into a clean image buffer
            if img_format == "PNG":
                target_mime, target_fmt, ext = "image/png", "PNG", ".png"
                clean = normalized.convert("RGBA") if normalized.mode in ("RGBA", "LA", "P") else normalized.convert("RGB")
            elif img_format == "WEBP":
                target_mime, target_fmt, ext = "image/webp", "WEBP", ".webp"
                clean = normalized.convert("RGBA") if normalized.mode in ("RGBA", "LA") else normalized.convert("RGB")
            elif img_format in ("JPEG", "JPG") or content_type == "image/jpeg":
                target_mime, target_fmt, ext = "image/jpeg", "JPEG", ".jpg"
                clean = normalized.convert("RGB")
            else:
                raise ValueError(f"Unsupported image format: {img_format or content_type}")

            out = io.BytesIO()
            save_kwargs = {"quality": 88} if target_fmt in ("JPEG", "WEBP") else {"optimize": True}
            clean.save(out, format=target_fmt, **save_kwargs)
            return out.getvalue(), target_mime, ext
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Invalid image file: {exc}") from exc


class MediaStorage:
    """Abstraction over local disk and S3-compatible object storage."""

    def _local_root(self) -> pathlib.Path:
        root = pathlib.Path(get_settings().local_storage_dir).resolve()
        root.mkdir(parents=True, exist_ok=True)
        return root

    def _safe_local_path(self, storage_key: str) -> pathlib.Path:
        root = self._local_root()
        target = (root / storage_key).resolve()
        if not str(target).startswith(str(root)):
            raise ValueError("Invalid storage key path")
        return target

    def _s3_client(self):
        import boto3
        settings = get_settings()
        kwargs = {
            "region_name": settings.s3_region or "auto",
            "aws_access_key_id": settings.s3_access_key_id,
            "aws_secret_access_key": settings.s3_secret_access_key,
        }
        if settings.s3_endpoint_url:
            kwargs["endpoint_url"] = settings.s3_endpoint_url
        return boto3.client("s3", **kwargs)

    def save_bytes(self, user_id: uuid.UUID, data: bytes, ext: str, mime_type: str) -> str:
        """Persist bytes under a user-scoped UUID key and return storage_key."""
        settings = get_settings()
        storage_key = f"{user_id}/{uuid.uuid4()}{ext}"

        if settings.storage_backend == "s3":
            client = self._s3_client()
            client.put_object(
                Bucket=settings.s3_bucket,
                Key=storage_key,
                Body=data,
                ContentType=mime_type,
            )
            return storage_key

        dest = self._safe_local_path(storage_key)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        return storage_key

    def read_bytes(self, storage_key: str) -> bytes:
        settings = get_settings()
        if settings.storage_backend == "s3":
            client = self._s3_client()
            resp = client.get_object(Bucket=settings.s3_bucket, Key=storage_key)
            return resp["Body"].read()

        path = self._safe_local_path(storage_key)
        if not path.exists():
            raise FileNotFoundError(storage_key)
        return path.read_bytes()

    def delete(self, storage_key: str) -> None:
        settings = get_settings()
        try:
            if settings.storage_backend == "s3":
                client = self._s3_client()
                client.delete_object(Bucket=settings.s3_bucket, Key=storage_key)
            else:
                path = self._safe_local_path(storage_key)
                if path.exists():
                    path.unlink()
        except Exception as exc:
            logger.warning("Failed to delete stored media %s: %s", storage_key, exc)


media_storage = MediaStorage()
