from __future__ import annotations

import base64
import json

from fastapi.testclient import TestClient

from tests.conftest import make_test_jwt


def test_unauthenticated_requests_rejected(client: TestClient) -> None:
    resp = client.get("/api/v1/cases")
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "unauthorized"


def test_expired_and_alg_none_tokens_rejected(client: TestClient) -> None:
    _, expired_token = make_test_jwt(expired=True)
    resp_exp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert resp_exp.status_code == 401

    header = base64.urlsafe_b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).rstrip(
        b"="
    )
    payload = base64.urlsafe_b64encode(
        json.dumps({"sub": "00000000-0000-0000-0000-000000000001", "exp": 9999999999}).encode()
    ).rstrip(b"=")
    unsigned_token = f"{header.decode()}.{payload.decode()}."
    resp_none = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {unsigned_token}"},
    )
    assert resp_none.status_code == 401


def test_cross_user_case_access_forbidden(client: TestClient) -> None:
    _, token_a = make_test_jwt(email="usera@example.org")
    _, token_b = make_test_jwt(email="userb@example.org")

    create_resp = client.post(
        "/api/v1/cases",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "title": "User A Private Case",
            "incident_type": "phishing",
            "retention_policy": "standard_90d",
        },
    )
    assert create_resp.status_code == 201
    case_id = create_resp.json()["id"]
    case_number = create_resp.json()["case_number"]

    # User B cannot read, update, or delete User A's case
    assert (
        client.get(
            f"/api/v1/cases/{case_id}",
            headers={"Authorization": f"Bearer {token_b}"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/cases/{case_id}",
            headers={"Authorization": f"Bearer {token_b}"},
            json={"title": "Tampered"},
        ).status_code
        == 403
    )
    assert (
        client.request(
            "DELETE",
            f"/api/v1/cases/{case_id}",
            headers={"Authorization": f"Bearer {token_b}"},
            json={"confirm_case_number": case_number},
        ).status_code
        == 403
    )


def test_cors_rejects_unlisted_origin_cleanly_without_500(client: TestClient) -> None:
    resp = client.get(
        "/api/v1/health",
        headers={"Origin": "https://untrusted.example.com/"},
    )
    assert resp.status_code == 200
    assert "access-control-allow-origin" not in resp.headers

    # Allowed origin with trailing slash normalized cleanly
    resp_ok = client.get(
        "/api/v1/health",
        headers={"Origin": "http://localhost:5173/"},
    )
    assert resp_ok.status_code == 200
    assert resp_ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
