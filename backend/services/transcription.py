from __future__ import annotations
"""Audio transcription service for voice journal snippets using Groq Whisper."""

from groq import Groq
from config import get_settings
from middleware.byok import BYOKKeys
from services.language import detect_language


async def transcribe_audio_file(
    file_obj,
    filename: str,
    byok: BYOKKeys | None = None,
) -> tuple[str, str]:
    """Transcribe an uploaded audio file without persisting raw audio."""
    settings = get_settings()
    groq_key = (byok.groq_api_key if byok else "") or settings.groq_api_key
    if not groq_key:
        raise RuntimeError("Groq API key is required for voice transcription (configure .env or Settings -> AI Keys).")

    client = Groq(api_key=groq_key)
    transcription = client.audio.transcriptions.create(
        file=(filename, file_obj),
        model="whisper-large-v3-turbo",
        response_format="text",
    )
    text = str(transcription)
    lang = detect_language(text)
    return text, lang
