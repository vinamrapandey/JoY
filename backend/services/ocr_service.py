from __future__ import annotations
"""Phase 4 Vision-LLM handwriting OCR service (Gemini Vision primary, OpenAI fallback)."""

import base64
import json
import logging
import re
from dataclasses import dataclass

from openai import AsyncOpenAI
from config import get_settings
from middleware.byok import BYOKKeys

logger = logging.getLogger(__name__)


@dataclass
class OCRResult:
    extracted_text: str
    detected_language: str
    unclear_notes: list[str]
    status: str  # "pending" | "failed"


def has_vision_credentials(byok: BYOKKeys | None = None) -> bool:
    settings = get_settings()
    return bool(
        (byok.gemini_api_key if byok else "")
        or settings.gemini_api_key
        or (byok.openai_api_key if byok else "")
        or settings.openai_api_key
    )


async def extract_handwriting_from_image(
    image_bytes: bytes,
    mime_type: str,
    language_hint: str = "auto",
    byok: BYOKKeys | None = None,
) -> OCRResult:
    """Transcribe handwritten journal pages using a multimodal Vision LLM."""
    settings = get_settings()
    gemini_key = (byok.gemini_api_key if byok else "") or settings.gemini_api_key
    openai_key = (byok.openai_api_key if byok else "") or settings.openai_api_key

    providers: list[tuple[str, AsyncOpenAI, str]] = []
    if gemini_key:
        providers.append(
            (
                "gemini-vision",
                AsyncOpenAI(
                    api_key=gemini_key,
                    base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
                ),
                settings.gemini_llm_model,
            )
        )
    if openai_key:
        providers.append(
            ("openai-vision", AsyncOpenAI(api_key=openai_key), settings.openai_llm_model)
        )

    if not providers:
        return OCRResult(
            extracted_text="",
            detected_language="en",
            unclear_notes=[
                "No Gemini or OpenAI Vision API key configured. Your original scan is preserved—type or add a key in Settings -> AI Keys."
            ],
            status="failed",
        )

    b64 = base64.b64encode(image_bytes).decode("ascii")
    data_url = f"data:{mime_type};base64,{b64}"

    instruction = (
        "Transcribe the handwritten journal page in this image verbatim.\n"
        f"Language hint: {language_hint}.\n"
        "Rules:\n"
        "- Preserve paragraph breaks and original language.\n"
        "- Do NOT paraphrase, correct grammar, or invent missing words.\n"
        "- If a word is illegible, write [unclear] inline and add a short note in unclear_notes.\n"
        "- Return ONLY a JSON object with this schema:\n"
        '{"extracted_text": "...", "detected_language": "en", "unclear_notes": ["..."]}'
    )

    last_exc: Exception | None = None
    for name, client, model in providers:
        try:
            resp = await client.chat.completions.create(
                model=model,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": instruction},
                            {"type": "image_url", "image_url": {"url": data_url}},
                        ],
                    }
                ],
                max_tokens=1600,
            )
            raw = (resp.choices[0].message.content or "").strip()
            cleaned = raw
            match = re.search(r"\{.*\}", cleaned, re.DOTALL)
            if match:
                cleaned = match.group(0)
            parsed = json.loads(cleaned)
            return OCRResult(
                extracted_text=str(parsed.get("extracted_text") or "").strip(),
                detected_language=str(parsed.get("detected_language") or "en")[:10],
                unclear_notes=[str(n) for n in (parsed.get("unclear_notes") or [])][:10],
                status="pending",
            )
        except Exception as exc:
            last_exc = exc
            logger.warning("Vision OCR provider %s failed: %s", name, exc)

    return OCRResult(
        extracted_text="",
        detected_language="en",
        unclear_notes=[f"Handwriting extraction failed ({last_exc}). Original scan preserved for manual entry."],
        status="failed",
    )
