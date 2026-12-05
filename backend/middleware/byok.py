from __future__ import annotations
"""BYOK (Bring Your Own Key) per-request header dependency."""

from dataclasses import dataclass
from fastapi import Depends, Header


@dataclass(frozen=True)
class BYOKKeys:
    groq_api_key: str = ""
    gemini_api_key: str = ""
    openai_api_key: str = ""
    jina_api_key: str = ""
    sarvam_api_key: str = ""


def get_byok_keys(
    x_groq_key: str = Header(default="", alias="X-Groq-Key"),
    x_gemini_key: str = Header(default="", alias="X-Gemini-Key"),
    x_openai_key: str = Header(default="", alias="X-OpenAI-Key"),
    x_jina_key: str = Header(default="", alias="X-Jina-Key"),
    x_sarvam_key: str = Header(default="", alias="X-Sarvam-Key"),
) -> BYOKKeys:
    return BYOKKeys(
        groq_api_key=x_groq_key.strip(),
        gemini_api_key=x_gemini_key.strip(),
        openai_api_key=x_openai_key.strip(),
        jina_api_key=x_jina_key.strip(),
        sarvam_api_key=x_sarvam_key.strip(),
    )


CurrentBYOK = Depends(get_byok_keys)
