from __future__ import annotations

from webcrawl import AuthenticationError, RateLimitError, WebcrawlError, describe_error
from webcrawl.errors import error_for_status, kind_for_status


def test_kind_for_status() -> None:
    assert kind_for_status(401) == "auth"
    assert kind_for_status(402) == "credits"
    assert kind_for_status(429) == "rate_limit"
    assert kind_for_status(404) == "not_found"
    assert kind_for_status(500) == "server"
    assert kind_for_status(400) == "bad_request"


def test_error_for_status_types() -> None:
    assert isinstance(error_for_status(401, "x"), AuthenticationError)
    assert isinstance(error_for_status(429, "x", retry_after=3), RateLimitError)
    err = error_for_status(429, "slow", retry_after=3)
    assert err.retry_after == 3


def test_describe_error() -> None:
    assert "API key" in describe_error(AuthenticationError("x", status=401))
    assert "3s" in describe_error(RateLimitError("x", retry_after=3))
    assert "out of credits" in describe_error(
        WebcrawlError("x", kind="credits", status=402)
    ).lower()
