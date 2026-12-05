from __future__ import annotations
"""Multi-provider LLM service with BYOK (Bring Your Own Key) and smart fallback."""

import logging
from openai import AsyncOpenAI
from config import get_settings
from middleware.byok import BYOKKeys
from services.language import detect_language, is_indic

logger = logging.getLogger(__name__)


def _resolve_keys(byok: BYOKKeys | None) -> tuple[str, str, str, str]:
    settings = get_settings()
    groq = (byok.groq_api_key if byok else "") or settings.groq_api_key
    gemini = (byok.gemini_api_key if byok else "") or settings.gemini_api_key
    openai = (byok.openai_api_key if byok else "") or settings.openai_api_key
    sarvam = (byok.sarvam_api_key if byok else "") or settings.sarvam_api_key
    return groq, gemini, openai, sarvam


def has_llm_credentials(byok: BYOKKeys | None = None) -> bool:
    """Return True if at least one LLM provider API key is available."""
    groq, gemini, openai, sarvam = _resolve_keys(byok)
    return bool(groq or gemini or openai or sarvam)


def _client_groq(api_key: str) -> AsyncOpenAI:
    return AsyncOpenAI(api_key=api_key, base_url="https://api.groq.com/openai/v1")


def _client_gemini(api_key: str) -> AsyncOpenAI:
    return AsyncOpenAI(api_key=api_key, base_url="https://generativelanguage.googleapis.com/v1beta/openai/")


def _client_openai(api_key: str) -> AsyncOpenAI:
    return AsyncOpenAI(api_key=api_key)


def _client_sarvam(api_key: str) -> AsyncOpenAI:
    return AsyncOpenAI(api_key=api_key, base_url="https://api.sarvam.ai/v1")


def _is_rate_limit(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "quota" in msg or "rate" in msg or "429" in msg


async def llm_complete_with_history(
    messages: list[dict],
    lang: str | None = None,
    max_tokens: int = 800,
    byok: BYOKKeys | None = None,
) -> str:
    """Run multi-turn chat completion across available providers (BYOK-aware)."""
    settings = get_settings()
    groq_key, gemini_key, openai_key, sarvam_key = _resolve_keys(byok)

    last_user_msg = next((m.get("content", "") for m in reversed(messages) if m.get("role") == "user"), "")
    detected_lang = lang or detect_language(last_user_msg)

    providers: list[tuple[str, AsyncOpenAI, str]] = []
    if is_indic(detected_lang):
        if gemini_key:
            providers.append(("gemini", _client_gemini(gemini_key), settings.llm_indic_primary))
        if sarvam_key:
            providers.append(("sarvam", _client_sarvam(sarvam_key), settings.llm_indic_fallback))
        if groq_key:
            providers.append(("groq", _client_groq(groq_key), settings.llm_english_primary))
        if openai_key:
            providers.append(("openai", _client_openai(openai_key), settings.openai_llm_model))
    else:
        if groq_key:
            providers.append(("groq", _client_groq(groq_key), settings.llm_english_primary))
            providers.append(("groq-fallback", _client_groq(groq_key), settings.llm_english_fallback))
        if gemini_key:
            providers.append(("gemini", _client_gemini(gemini_key), settings.gemini_llm_model))
        if openai_key:
            providers.append(("openai", _client_openai(openai_key), settings.openai_llm_model))

    if not providers:
        raise RuntimeError("No AI provider API key configured. Add a key in Settings -> AI Keys (BYOK).")

    last_exc: Exception | None = None
    for name, client, model in providers:
        try:
            resp = await client.chat.completions.create(
                model=model,
                messages=messages,
                max_tokens=max_tokens,
            )
            return (resp.choices[0].message.content or "").strip()
        except Exception as exc:
            last_exc = exc
            logger.warning("LLM provider %s (%s) failed: %s", name, model, exc)
            if not _is_rate_limit(exc) and len(providers) == 1:
                raise

    assert last_exc is not None
    raise last_exc


async def llm_complete(
    prompt: str,
    lang: str | None = None,
    max_tokens: int = 800,
    byok: BYOKKeys | None = None,
) -> str:
    return await llm_complete_with_history(
        messages=[{"role": "user", "content": prompt}],
        lang=lang,
        max_tokens=max_tokens,
        byok=byok,
    )
