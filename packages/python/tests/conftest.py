from __future__ import annotations

import pytest


@pytest.fixture
def api_key() -> str:
    return "wc_live_test_key"


@pytest.fixture
def base_url() -> str:
    return "https://api.test"
