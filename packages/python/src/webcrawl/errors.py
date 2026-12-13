"""Typed exceptions for the Webcrawl Python SDK."""

from __future__ import annotations

from typing import Any, Optional


class WebcrawlError(Exception):
    """Base error for all Webcrawl SDK failures."""

    def __init__(
        self,
        message: str,
        *,
        kind: str = "bad_request",
        status: Optional[int] = None,
        retry_after: Optional[float] = None,
        body: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.kind = kind
        self.status = status
        self.retry_after = retry_after
        self.body = body


class AuthenticationError(WebcrawlError):
    """Raised on HTTP 401/403."""

    def __init__(
        self,
        message: str,
        *,
        status: Optional[int] = None,
        body: Any = None,
    ) -> None:
        super().__init__(message, kind="auth", status=status, body=body)


class RateLimitError(WebcrawlError):
    """Raised on HTTP 429."""

    def __init__(
        self,
        message: str,
        *,
        status: int = 429,
        retry_after: Optional[float] = None,
        body: Any = None,
    ) -> None:
        super().__init__(
            message,
            kind="rate_limit",
            status=status,
            retry_after=retry_after,
            body=body,
        )


class CreditsError(WebcrawlError):
    """Raised on HTTP 402 (out of credits)."""

    def __init__(
        self,
        message: str,
        *,
        status: int = 402,
        body: Any = None,
    ) -> None:
        super().__init__(message, kind="credits", status=status, body=body)


class NotFoundError(WebcrawlError):
    """Raised on HTTP 404."""

    def __init__(
        self,
        message: str,
        *,
        status: int = 404,
        body: Any = None,
    ) -> None:
        super().__init__(message, kind="not_found", status=status, body=body)


class APIError(WebcrawlError):
    """Raised on other HTTP API failures (4xx/5xx)."""

    def __init__(
        self,
        message: str,
        *,
        kind: str = "bad_request",
        status: Optional[int] = None,
        retry_after: Optional[float] = None,
        body: Any = None,
    ) -> None:
        super().__init__(
            message,
            kind=kind,
            status=status,
            retry_after=retry_after,
            body=body,
        )


class TimeoutError(WebcrawlError):
    """Raised when a request times out."""

    def __init__(self, message: str) -> None:
        super().__init__(message, kind="timeout")


class NetworkError(WebcrawlError):
    """Raised when the network request fails before an HTTP response."""

    def __init__(self, message: str) -> None:
        super().__init__(message, kind="network")


def kind_for_status(status: int) -> str:
    if status in (401, 403):
        return "auth"
    if status == 402:
        return "credits"
    if status == 429:
        return "rate_limit"
    if status == 404:
        return "not_found"
    if status >= 500:
        return "server"
    return "bad_request"


def error_for_status(
    status: int,
    message: str,
    *,
    retry_after: Optional[float] = None,
    body: Any = None,
) -> WebcrawlError:
    kind = kind_for_status(status)
    if kind == "auth":
        return AuthenticationError(message, status=status, body=body)
    if kind == "rate_limit":
        return RateLimitError(
            message, status=status, retry_after=retry_after, body=body
        )
    if kind == "credits":
        return CreditsError(message, status=status, body=body)
    if kind == "not_found":
        return NotFoundError(message, status=status, body=body)
    return APIError(
        message,
        kind=kind,
        status=status,
        retry_after=retry_after,
        body=body,
    )


def describe_error(err: object, base_url: str = "https://webcrawl.app") -> str:
    """One actionable sentence for people reading the error."""
    if not isinstance(err, WebcrawlError):
        return str(err) if isinstance(err, Exception) else str(err)

    if err.kind == "auth":
        return (
            "Your API key is missing or invalid. "
            "Set WEBCRAWL_API_KEY or run `npx webcrawl login`."
        )
    if err.kind == "credits":
        return f"You are out of credits. Add more at {base_url}/account."
    if err.kind == "rate_limit":
        if err.retry_after:
            return f"Rate limited. Retry in {err.retry_after}s."
        return "Rate limited. Wait a moment and retry."
    if err.kind == "timeout":
        return "The request timed out. Try again, or narrow the request."
    if err.kind == "network":
        return f"Could not reach {base_url}. Check your connection or WEBCRAWL_URL."
    return err.message
