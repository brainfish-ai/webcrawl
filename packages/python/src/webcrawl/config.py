"""Defaults and environment helpers for the Webcrawl Python SDK."""

from __future__ import annotations

import os
from typing import Optional

DEFAULT_BASE_URL = "https://webcrawl.app"
DEFAULT_TIMEOUT = 60.0
DEFAULT_MAX_RETRIES = 0
DEFAULT_USER_AGENT = "webcrawl-python/0.1.0"


def env_api_key(env: Optional[dict[str, str]] = None) -> Optional[str]:
    source = env if env is not None else os.environ
    value = source.get("WEBCRAWL_API_KEY")
    if value and value.strip():
        return value.strip()
    return None


def env_base_url(env: Optional[dict[str, str]] = None) -> str:
    source = env if env is not None else os.environ
    value = source.get("WEBCRAWL_URL")
    if value and value.strip():
        return value.strip().rstrip("/")
    return DEFAULT_BASE_URL
