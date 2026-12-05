from __future__ import annotations

import json
import logging
import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from app.core.auth import _get_jwks_client
from tests.conftest import make_test_jwt


def _generate_es256_key_and_jwk(kid: str) -> tuple[ec.EllipticCurvePrivateKey, dict[str, Any]]:
    private_key = ec.generate_private_key(ec.SECP256R1())
    jwk_dict = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(private_key.public_key()))
    jwk_dict.update({"kid": kid, "use": "sig", "alg": "ES256"})
    return private_key, jwk_dict


def _make_es256_jwt(
    private_key: ec.EllipticCurvePrivateKey,
    *,
    kid: str | None = "kid-primary",
    user_id: uuid.UUID | None = None,
    audience: str = "authenticated",
    expired: bool = False,
) -> tuple[uuid.UUID, str]:
    uid = user_id or uuid.uuid4()
    now = datetime.now(UTC)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(hours=1)
    payload = {
        "sub": str(uid),
        "email": "es256.investigator@example.org",
        "aud": audience,
        "exp": int(exp.timestamp()),
        "user_metadata": {"full_name": "ES256 Investigator"},
    }
    headers = {"kid": kid} if kid is not None else None
    token = jwt.encode(payload, private_key, algorithm="ES256", headers=headers)
    return uid, token


def _mock_jwks_transport(
    monkeypatch: pytest.MonkeyPatch,
    handler: Callable[[httpx.Request], httpx.Response],
) -> None:
    real_client_cls = httpx.Client

    def fake_client(*args: Any, **kwargs: Any) -> httpx.Client:
        kwargs["transport"] = httpx.MockTransport(handler)
        return real_client_cls(*args, **kwargs)

    monkeypatch.setattr("app.core.auth.httpx.Client", fake_client)


@pytest.fixture(autouse=True)
def _clear_jwks_cache() -> None:
    _get_jwks_client.cache_clear()
    yield
    _get_jwks_client.cache_clear()


def test_valid_es256_jwt_verifies_matching_kid_and_caches_jwks(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    key_one, jwk_one = _generate_es256_key_and_jwk("kid-one")
    _, jwk_two = _generate_es256_key_and_jwk("kid-two")

    fetch_count = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal fetch_count
        fetch_count += 1
        assert request.url.path == "/auth/v1/.well-known/jwks.json"
        assert request.headers.get("accept") == "application/json"
        return httpx.Response(200, json={"keys": [jwk_two, jwk_one]})

    _mock_jwks_transport(monkeypatch, handler)

    uid, token = _make_es256_jwt(key_one, kid="kid-one")
    headers = {"Authorization": f"Bearer {token}", "Origin": "http://localhost:5173"}

    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["id"] == str(uid)
    assert me_resp.headers.get("access-control-allow-origin") == "http://localhost:5173"

    cases_resp = client.get("/api/v1/cases", headers=headers)
    assert cases_resp.status_code == 200
    assert cases_resp.json() == {"items": []}

    dash_resp = client.get("/api/v1/dashboard/summary", headers=headers)
    assert dash_resp.status_code == 200

    assert fetch_count == 1


def test_es256_rejects_bad_signature_expired_audience_and_kid_issues(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    valid_key, valid_jwk = _generate_es256_key_and_jwk("kid-valid")
    wrong_key, _ = _generate_es256_key_and_jwk("kid-wrong")

    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"keys": [valid_jwk]})

    _mock_jwks_transport(monkeypatch, handler)

    # Wrong signature for valid kid
    _, bad_sig_token = _make_es256_jwt(wrong_key, kid="kid-valid")
    assert (
        client.get(
            "/api/v1/cases",
            headers={"Authorization": f"Bearer {bad_sig_token}"},
        ).status_code
        == 401
    )

    # Expired token
    _, expired_token = _make_es256_jwt(valid_key, kid="kid-valid", expired=True)
    assert (
        client.get(
            "/api/v1/cases",
            headers={"Authorization": f"Bearer {expired_token}"},
        ).status_code
        == 401
    )

    # Invalid audience
    _, wrong_aud_token = _make_es256_jwt(valid_key, kid="kid-valid", audience="anon")
    assert (
        client.get(
            "/api/v1/cases",
            headers={"Authorization": f"Bearer {wrong_aud_token}"},
        ).status_code
        == 401
    )

    # Unknown kid
    _, unknown_kid_token = _make_es256_jwt(valid_key, kid="kid-missing")
    assert (
        client.get(
            "/api/v1/cases",
            headers={"Authorization": f"Bearer {unknown_kid_token}"},
        ).status_code
        == 401
    )

    # Missing kid in header
    _, no_kid_token = _make_es256_jwt(valid_key, kid=None)
    resp_no_kid = client.get(
        "/api/v1/cases",
        headers={"Authorization": f"Bearer {no_kid_token}"},
    )
    assert resp_no_kid.status_code == 401
    assert resp_no_kid.json()["error"]["code"] == "unauthorized"


def test_missing_or_malformed_authorization_header_rejected(client: TestClient) -> None:
    for bad_header in [None, "Token abc", "Bearer ", "Bearer not-a-valid-jwt"]:
        headers = {"Authorization": bad_header} if bad_header is not None else {}
        resp = client.get("/api/v1/cases", headers=headers)
        assert resp.status_code == 401
        assert resp.json()["error"]["code"] == "unauthorized"


@pytest.mark.parametrize(
    "response_factory",
    [
        lambda req: httpx.Response(200, text="<!doctype html><html><body>SPA</body></html>"),
        lambda req: httpx.Response(200, content=b""),
        lambda req: httpx.Response(200, json={"keys": []}),
        lambda req: httpx.Response(502, text="Bad Gateway"),
    ],
)
def test_malformed_empty_or_error_jwks_returns_503_with_cors_and_no_secret_leak(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    response_factory: Callable[[httpx.Request], httpx.Response],
) -> None:
    key, _ = _generate_es256_key_and_jwk("kid-test")
    _, token = _make_es256_jwt(key, kid="kid-test")

    def handler(request: httpx.Request) -> httpx.Response:
        return response_factory(request)

    _mock_jwks_transport(monkeypatch, handler)

    with caplog.at_level(logging.WARNING, logger="sakshyasetu.auth"):
        resp = client.get(
            "/api/v1/cases",
            headers={
                "Authorization": f"Bearer {token}",
                "Origin": "http://localhost:5173",
            },
        )

    assert resp.status_code == 503
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"
    body = resp.json()
    assert body["error"]["code"] == "auth_service_unavailable"
    assert token not in resp.text
    assert "traceback" not in resp.text.lower()
    assert all(token not in record.getMessage() for record in caplog.records)


def test_jwks_network_exception_and_raw_json_error_fail_cleanly(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    key, _ = _generate_es256_key_and_jwk("kid-net")
    _, token = _make_es256_jwt(key, kid="kid-net")

    def failing_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    _mock_jwks_transport(monkeypatch, failing_handler)

    resp_net = client.get(
        "/api/v1/cases",
        headers={
            "Authorization": f"Bearer {token}",
            "Origin": "http://localhost:5173",
        },
    )
    assert resp_net.status_code == 503
    assert resp_net.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert resp_net.json()["error"]["code"] == "auth_service_unavailable"

    # Also verify fallback protection if a custom client raises raw JSONDecodeError
    class _BrokenJWKClient:
        def get_signing_key_from_jwt(self, _token: str) -> Any:
            raise json.JSONDecodeError("Expecting value", "", 0)

    _get_jwks_client.cache_clear()
    monkeypatch.setattr("app.core.auth._get_jwks_client", lambda _url: _BrokenJWKClient())
    resp_json = client.get(
        "/api/v1/cases",
        headers={
            "Authorization": f"Bearer {token}",
            "Origin": "http://localhost:5173",
        },
    )
    assert resp_json.status_code == 503
    assert resp_json.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert resp_json.json()["error"]["code"] == "auth_service_unavailable"

    # HS256 test tokens still continue to work alongside ES256 support
    _, hs_token = make_test_jwt()
    hs_resp = client.get("/api/v1/cases", headers={"Authorization": f"Bearer {hs_token}"})
    assert hs_resp.status_code == 200
