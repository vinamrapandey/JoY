from __future__ import annotations

import base64
import io
import json
import os
import pathlib
import sys
import time
import uuid

import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

# Ensure backend directory is importable
BACKEND_DIR = pathlib.Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("STORAGE_BACKEND", "local")

from config import get_settings  # noqa: E402
from database import Base, get_db  # noqa: E402
from main import app  # noqa: E402
from middleware.auth import get_current_user  # noqa: E402
from models import User  # noqa: E402
from services import semantic_cache  # noqa: E402


def _make_forged_jwt(aud: str = "ztech-mindvault") -> str:
    header = base64.urlsafe_b64encode(json.dumps({"alg": "none"}).encode()).rstrip(b"=").decode()
    payload = (
        base64.urlsafe_b64encode(
            json.dumps({"aud": aud, "exp": int(time.time()) + 3600, "user_id": "attacker"}).encode()
        )
        .rstrip(b"=")
        .decode()
    )
    return f"{header}.{payload}.forgedsig"


def _make_jpeg_with_exif() -> bytes:
    img = Image.new("RGB", (32, 32), color=(148, 78, 135))
    exif = Image.Exif()
    exif[0x010F] = "SecretCameraBrand"
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif.tobytes())
    return buf.getvalue()


@pytest_asyncio.fixture()
async def test_env(tmp_path):
    settings = get_settings()
    settings.local_storage_dir = str(tmp_path / "media")

    db_file = tmp_path / "test.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}", echo=False)
    session_maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with session_maker() as seed_db:
        user_a = User(id=uuid.uuid4(), firebase_uid="uid_a", username="alice", email="alice@example.com")
        user_b = User(id=uuid.uuid4(), firebase_uid="uid_b", username="bob", email="bob@example.com")
        seed_db.add_all([user_a, user_b])
        await seed_db.commit()

    active_user = {"user": user_a}

    async def override_get_db():
        async with session_maker() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    async def override_current_user():
        async with session_maker() as session:
            return await session.get(User, active_user["user"].id)

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_current_user

    with TestClient(app) as client:
        yield client, active_user, user_a, user_b, tmp_path

    app.dependency_overrides.clear()
    await engine.dispose()


def test_forged_jwt_rejected_without_override(tmp_path):
    """Verify MindVault's unverified base64 JWT bypass is gone."""
    app.dependency_overrides.clear()
    settings = get_settings()
    orig = settings.dev_auth_bypass
    try:
        settings.dev_auth_bypass = False
        with TestClient(app) as client:
            assert client.get("/auth/me", headers={"Authorization": f"Bearer {_make_forged_jwt()}"}).status_code == 401
            assert client.get("/auth/me", headers={"Authorization": "Bearer dev-local-token"}).status_code == 401
        settings.dev_auth_bypass = True
        with TestClient(app) as client:
            assert client.get("/auth/me", headers={"Authorization": f"Bearer {_make_forged_jwt()}"}).status_code == 401
    finally:
        settings.dev_auth_bypass = orig


def test_phase2_mood_stats_privacy_consent_and_byok(test_env, monkeypatch):
    client, _, _, _, _ = test_env

    # Create one private entry (AI off) and one consenting entry (AI on)
    priv = client.post(
        "/api/entries",
        json={
            "title": "Private day",
            "content": "<p>Confidential thoughts about burnout and recovery.</p>",
            "mood": "tired",
            "mood_intensity": 2,
            "writing_duration_sec": 120,
            "allow_ai_processing": False,
        },
    )
    assert priv.status_code == 201
    priv_id = priv.json()["id"]

    pub = client.post(
        "/api/entries",
        json={
            "title": "Morning clarity",
            "content": "<p>Feeling grateful for a calm walk in the park today.</p>",
            "mood": "grateful",
            "mood_intensity": 5,
            "writing_duration_sec": 180,
            "allow_ai_processing": True,
        },
    )
    assert pub.status_code == 201
    pub_id = pub.json()["id"]

    # 1. Deterministic mood stats include ALL entries (no AI)
    stats = client.get("/api/reflections/mood-stats?days=30")
    assert stats.status_code == 200
    sdata = stats.json()
    assert sdata["total_entries"] == 2
    assert sdata["total_writing_minutes"] == 5
    assert sdata["mood_counts"]["tired"] == 1
    assert sdata["mood_counts"]["grateful"] == 1

    # 2. Private entry blocked from follow-ups and excluded from search
    assert client.post(f"/api/entries/{priv_id}/followups").status_code == 403
    search = client.get("/api/entries/search/semantic?q=recovery")
    assert search.status_code == 200
    assert search.json()["excluded_private_count"] == 1
    assert len(search.json()["results"]) == 0

    search_ok = client.get("/api/entries/search/semantic?q=grateful")
    assert search_ok.status_code == 200
    assert len(search_ok.json()["results"]) == 1
    assert search_ok.json()["results"][0]["entry"]["id"] == pub_id

    # 3. Mock LLM calls & verify BYOK key propagation for follow-ups, reflection report, and chat
    seen_byok = []

    async def fake_llm_complete(prompt: str, lang=None, max_tokens=800, byok=None):
        seen_byok.append(byok.groq_api_key if byok else "")
        if "follow-up questions" in prompt:
            return '["What made that walk feel grounding?", "How can you protect more quiet mornings?"]'
        return json.dumps({
            "title": "Gratitude & Grounding",
            "themes": ["mindful mornings", "gratitude"],
            "summary_markdown": "You noticed calm during morning walks.",
        })

    async def fake_llm_history(messages, lang=None, max_tokens=700, byok=None):
        seen_byok.append(byok.groq_api_key if byok else "")
        return "You felt grateful after your morning walk [Entry 1]."

    monkeypatch.setattr("services.journal_ai.has_llm_credentials", lambda byok=None: bool(byok and byok.groq_api_key))
    monkeypatch.setattr("services.journal_ai.llm_complete", fake_llm_complete)
    monkeypatch.setattr("services.journal_ai.llm_complete_with_history", fake_llm_history)

    headers = {"X-Groq-Key": "gsk_test_byok_123"}

    fu = client.post(f"/api/entries/{pub_id}/followups", headers=headers)
    assert fu.status_code == 200
    assert len(fu.json()["followup_questions"]) == 2

    today = pub.json()["entry_date"]
    rep = client.post(
        "/api/reflections/generate",
        json={"period_type": "weekly", "period_start": today, "period_end": today},
        headers=headers,
    )
    assert rep.status_code == 201
    rdata = rep.json()
    assert rdata["entry_count"] == 1
    assert rdata["excluded_private_count"] == 1
    assert rdata["title"] == "Gratitude & Grounding"

    chat = client.post(
        "/api/journal-chat/message",
        json={"message": "What brought me gratitude?"},
        headers=headers,
    )
    assert chat.status_code == 200
    cdata = chat.json()
    assert "Entry 1" in cdata["reply"]["content"]
    assert len(cdata["cited_entries"]) == 1
    assert cdata["cited_entries"][0]["id"] == pub_id
    assert all(k == "gsk_test_byok_123" for k in seen_byok)


def test_phase3_idea_boards_and_phase4_handwriting_ocr(test_env, monkeypatch):
    client, active_user, user_a, user_b, _ = test_env

    # Create a journal entry to link from an idea card
    entry = client.post(
        "/api/entries",
        json={"title": "Career spark", "content": "<p>Thinking about writing a book.</p>", "mood": "hopeful"},
    ).json()

    # ── Phase 3: Idea Boards ──
    board = client.post("/api/boards", json={"title": "2027 Projects", "description": "Creative ideas"})
    assert board.status_code == 201
    board_id = board.json()["id"]

    c1 = client.post(
        f"/api/boards/{board_id}/cards",
        json={
            "title": "Write Book",
            "content": "Outline chapters",
            "category": "writing",
            "pos_x": 100,
            "pos_y": 150,
            "linked_entry_id": entry["id"],
        },
    )
    assert c1.status_code == 201
    c1_id = c1.json()["id"]

    c2 = client.post(
        f"/api/boards/{board_id}/cards",
        json={"title": "Research Notes", "content": "Collect essays", "category": "research"},
    )
    assert c2.status_code == 201
    c2_id = c2.json()["id"]

    # Drag position update & connect cards
    moved = client.patch(f"/api/boards/{board_id}/cards/{c1_id}", json={"pos_x": 320.5, "pos_y": 240.0})
    assert moved.status_code == 200
    assert moved.json()["pos_x"] == 320.5

    conn = client.post(
        f"/api/boards/{board_id}/connections",
        json={"source_card_id": c1_id, "target_card_id": c2_id, "label": "feeds"},
    )
    assert conn.status_code == 201

    # Cross-user isolation on boards
    active_user["user"] = user_b
    assert client.get(f"/api/boards/{board_id}").status_code == 404
    active_user["user"] = user_a

    # ── Phase 4: Physical-to-Digital Scan & OCR ──
    from services.ocr_service import OCRResult

    async def fake_ocr(image_bytes, mime_type, language_hint="auto", byok=None):
        assert byok is not None and byok.gemini_api_key == "gem_test_byok"
        return OCRResult(
            extracted_text="Today felt surprisingly peaceful.\n\n[unclear] garden.",
            detected_language="en",
            unclear_notes=["One word before 'garden' was smudged."],
            status="pending",
        )

    monkeypatch.setattr("routes.scans.extract_handwriting_from_image", fake_ocr)

    scan_bytes = _make_jpeg_with_exif()
    scan_res = client.post(
        "/api/scans/extract",
        files={"file": ("page1.jpg", scan_bytes, "image/jpeg")},
        data={"language_hint": "English", "allow_ai_processing": "false"},
        headers={"X-Gemini-Key": "gem_test_byok"},
    )
    assert scan_res.status_code == 201
    scanned = scan_res.json()
    assert scanned["source_type"] == "scan"
    assert scanned["ocr_status"] == "pending"
    assert len(scanned["attachments"]) == 1
    assert scanned["attachments"][0]["role"] == "scan_original"

    # Manual correction & confirmation
    conf = client.post(
        f"/api/scans/{scanned['id']}/confirm",
        json={
            "title": "Morning Notebook Page",
            "content": "<p>Today felt surprisingly peaceful.</p><p>Sat in the garden.</p>",
            "mood": "calm",
            "mood_intensity": 4,
            "allow_ai_processing": False,
        },
    )
    assert conf.status_code == 200
    confirmed = conf.json()
    assert confirmed["ocr_status"] == "reviewed"
    assert confirmed["title"] == "Morning Notebook Page"
    assert len(confirmed["attachments"]) == 1


@pytest.mark.asyncio
async def test_semantic_cache_requires_user_id():
    assert await semantic_cache.get_cached_response("hello", "summary", user_id=None) is None
    await semantic_cache.set_cached_response("hello", "secret", "summary", user_id=None)


def test_onboarding_prompt_avoidance_and_entry_lifecycle(test_env):
    client, active_user, user_a, user_b, tmp_path = test_env

    # 1. Onboarding profile
    prof = client.get("/api/profile")
    assert prof.status_code == 200
    assert prof.json()["onboarded"] is False

    updated = client.put(
        "/api/profile",
        json={
            "life_goals": ["Understand my emotions"],
            "interests": ["Mindfulness"],
            "preferred_prompt_style": "gentle",
            "default_intensity": "gentle",
            "topics_to_avoid": ["gratitude"],
            "ai_enabled_by_default": False,
            "onboarded": True,
        },
    )
    assert updated.status_code == 200
    assert updated.json()["onboarded"] is True

    # 2. Prompt recommendation avoids blocked category/topic & works without AI
    prompt_res = client.post(
        "/api/prompts/recommend",
        json={"mood": "calm", "intensity": "gentle", "available_minutes": 2, "use_ai": False},
    )
    assert prompt_res.status_code == 200
    pdata = prompt_res.json()
    assert pdata["source"] == "curated"
    assert "gratitude" not in pdata["category"].lower()
    assert "gratitude" not in pdata["text"].lower()

    # 3. Upload image & confirm EXIF metadata was stripped
    img_bytes = _make_jpeg_with_exif()
    upload_res = client.post(
        "/api/media",
        files={"file": ("photo.jpg", img_bytes, "image/jpeg")},
    )
    assert upload_res.status_code == 201
    media = upload_res.json()

    dl_res = client.get(media["url"])
    assert dl_res.status_code == 200
    downloaded_img = Image.open(io.BytesIO(dl_res.content))
    assert len(downloaded_img.getexif()) == 0

    # 4. Create entry with attachment
    create_res = client.post(
        "/api/entries",
        json={
            "title": "Quiet evening",
            "content": "<p>Took a slow walk and felt much lighter.</p>",
            "mood": "calm",
            "mood_intensity": 4,
            "prompt_id": pdata["id"],
            "prompt_text_snapshot": pdata["text"],
            "question_intensity": "gentle",
            "available_minutes": 2,
            "writing_duration_sec": 95,
            "allow_ai_processing": False,
            "media_ids": [media["id"]],
        },
    )
    assert create_res.status_code == 201
    entry = create_res.json()
    assert len(entry["attachments"]) == 1

    # 5. Cross-user isolation check: User B cannot view entry or media
    active_user["user"] = user_b
    assert client.get(f"/api/entries/{entry['id']}").status_code == 404
    assert client.get(media["url"]).status_code == 404
    assert client.delete(f"/api/entries/{entry['id']}").status_code == 404

    # 6. Export Markdown & Delete entry (cascading media deletion)
    active_user["user"] = user_a
    export_res = client.get("/api/entries/export?format=markdown")
    assert export_res.status_code == 200
    assert "Quiet evening" in export_res.text

    del_res = client.delete(f"/api/entries/{entry['id']}")
    assert del_res.status_code == 204
    assert client.get(f"/api/entries/{entry['id']}").status_code == 404
    assert client.get(media["url"]).status_code == 404
    # Confirm physical file was deleted from disk
    media_files = list((tmp_path / "media").rglob("*"))
    assert all(p.is_dir() for p in media_files)
