from __future__ import annotations
"""Privacy-safe monitoring helpers.

Private journal content MUST NOT be traced to external telemetry services by default.
"""

import os
from config import get_settings

settings = get_settings()

# Ensure LangSmith tracing is explicitly disabled unless opted-in via ENABLE_AI_TRACING=true
if settings.enable_ai_tracing and settings.langchain_api_key:
    os.environ["LANGCHAIN_TRACING_V2"] = "true"
    os.environ["LANGCHAIN_API_KEY"] = settings.langchain_api_key
    os.environ["LANGCHAIN_PROJECT"] = settings.langchain_project
    os.environ["LANGCHAIN_ENDPOINT"] = settings.langchain_endpoint
else:
    os.environ["LANGCHAIN_TRACING_V2"] = "false"


def is_monitoring_enabled() -> bool:
    """Return True only if explicit AI tracing is enabled and configured."""
    return bool(settings.enable_ai_tracing and settings.langchain_api_key)
