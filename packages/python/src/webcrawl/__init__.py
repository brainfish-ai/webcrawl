"""Official Python SDK for Webcrawl."""

from .async_client import AsyncWebcrawl
from .client import Webcrawl
from .config import DEFAULT_BASE_URL
from .errors import (
    APIError,
    AuthenticationError,
    CreditsError,
    NetworkError,
    NotFoundError,
    RateLimitError,
    TimeoutError,
    WebcrawlError,
    describe_error,
)

__all__ = [
    "DEFAULT_BASE_URL",
    "APIError",
    "AsyncWebcrawl",
    "AuthenticationError",
    "CreditsError",
    "NetworkError",
    "NotFoundError",
    "RateLimitError",
    "TimeoutError",
    "Webcrawl",
    "WebcrawlError",
    "describe_error",
]

__version__ = "0.1.0"
