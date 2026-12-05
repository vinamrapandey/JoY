from __future__ import annotations
"""Firebase authentication middleware with explicit opt-in local dev bypass."""

import logging
import os
import pathlib
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import firebase_admin
from firebase_admin import auth as firebase_auth, credentials

from config import get_settings
from database import get_db
from models import User

logger = logging.getLogger(__name__)
security = HTTPBearer(auto_error=False)
settings = get_settings()

_firebase_initialized = False


def _init_firebase() -> None:
    global _firebase_initialized
    if _firebase_initialized or firebase_admin._DEFAULT_APP_NAME in firebase_admin._apps:
        _firebase_initialized = True
        return

    local_sa_path = pathlib.Path(__file__).parent.parent / "firebase-service-account.json"
    render_sa_path = pathlib.Path("/etc/secrets/firebase-service-account.json")

    if os.getenv("GOOGLE_APPLICATION_CREDENTIALS"):
        cred = credentials.ApplicationDefault()
    elif local_sa_path.exists():
        cred = credentials.Certificate(str(local_sa_path))
    elif render_sa_path.exists():
        cred = credentials.Certificate(str(render_sa_path))
    else:
        cred = credentials.ApplicationDefault()

    project_id = settings.firebase_project_id or os.getenv("FIREBASE_PROJECT_ID")
    opts = {"projectId": project_id} if project_id else {}
    firebase_admin.initialize_app(cred, opts)
    _firebase_initialized = True
    logger.info("Firebase Admin SDK initialized")


def _ensure_firebase_ready() -> None:
    try:
        _init_firebase()
    except Exception as exc:
        logger.debug("Firebase Admin SDK initialization deferred: %s", exc)


async def _get_or_provision_user(
    db: AsyncSession,
    firebase_uid: str,
    email: str = "",
    display_name: str = "",
) -> User:
    result = await db.execute(select(User).where(User.firebase_uid == firebase_uid))
    user = result.scalar_one_or_none()

    if not user:
        username = display_name or (email.split("@")[0] if email else firebase_uid[:12])
        base_username = username[:40]
        username = base_username
        suffix = 1
        while True:
            existing = await db.execute(select(User).where(User.username == username))
            if not existing.scalar_one_or_none():
                break
            username = f"{base_username}{suffix}"
            suffix += 1

        try:
            user = User(firebase_uid=firebase_uid, username=username, email=email or None)
            db.add(user)
            await db.flush()
            await db.refresh(user)
        except IntegrityError:
            await db.rollback()
            result = await db.execute(select(User).where(User.firebase_uid == firebase_uid))
            user = result.scalar_one_or_none()
            if not user:
                raise HTTPException(status_code=500, detail="User provisioning conflict")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account is disabled")

    return user


async def get_current_user(
    credentials_header: HTTPAuthorizationCredentials | None = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Verify Firebase ID token cryptographically, or allow dev user ONLY if DEV_AUTH_BYPASS=true."""
    live_settings = get_settings()

    if (
        live_settings.dev_auth_bypass
        and credentials_header is not None
        and credentials_header.credentials == "dev-local-token"
    ):
        return await _get_or_provision_user(
            db,
            firebase_uid="local-dev-user",
            email="local@joy.dev",
            display_name="Local Writer",
        )

    if credentials_header is None or not credentials_header.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
        )

    _ensure_firebase_ready()
    id_token = credentials_header.credentials

    try:
        decoded = firebase_auth.verify_id_token(id_token, check_revoked=False)
    except Exception as exc:
        logger.warning("Firebase token verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
        )

    firebase_uid: str | None = decoded.get("user_id") or decoded.get("sub") or decoded.get("uid")
    if not firebase_uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token missing subject",
        )

    email: str = decoded.get("email", "")
    display_name: str = decoded.get("name", "") or decoded.get("display_name", "")
    return await _get_or_provision_user(db, firebase_uid, email=email, display_name=display_name)


CurrentUser = Depends(get_current_user)
