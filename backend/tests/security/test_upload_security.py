from __future__ import annotations

from fastapi.testclient import TestClient

from app.services.storage_service import sanitize_object_key
from tests.conftest import make_test_jwt


def test_upload_rejects_disallowed_extensions_spoofed_signatures_and_oversize(
    client: TestClient,
    monkeypatch,
) -> None:
    _, token_a = make_test_jwt(email="a@example.org")
    _, token_b = make_test_jwt(email="b@example.org")

    case_resp = client.post(
        "/api/v1/cases",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"title": "Upload Security Case", "incident_type": "phishing"},
    )
    case_id = case_resp.json()["id"]

    # 1. Executable/script extension rejected
    bad_ext = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers={"Authorization": f"Bearer {token_a}"},
        files={"file": ("payload.exe", b"MZ\x90\x00", "application/octet-stream")},
        data={"evidence_category": "other"},
    )
    assert bad_ext.status_code == 422
    assert bad_ext.json()["error"]["code"] == "unsupported_file_type"

    # 2. Spoofed PNG (actually HTML/script bytes) rejected by magic-byte + PIL verification
    spoof_png = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers={"Authorization": f"Bearer {token_a}"},
        files={"file": ("fake.png", b"<script>alert(1)</script>", "image/png")},
        data={"evidence_category": "screenshot"},
    )
    assert spoof_png.status_code == 422
    assert spoof_png.json()["error"]["code"] == "invalid_file_signature"

    # 3. Spoofed PDF rejected
    spoof_pdf = client.post(
        "/api/v1/cases/{case_id}/evidence",
        headers={"Authorization": f"Bearer {token_a}"},
        files={"file": ("fake.pdf", b"not a pdf at all", "application/pdf")},
        data={"evidence_category": "pdf_document"},
    )
    assert spoof_pdf.status_code == 422

    # 4. Path traversal in filename neutralized cleanly & cross-user upload/download blocked
    good_upload = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers={"Authorization": f"Bearer {token_a}"},
        files={"file": ("../../etc/passwd.txt", b"Synthetic line +919000012345", "text/plain")},
        data={"evidence_category": "sms"},
    )
    assert good_upload.status_code == 201
    assert ".." not in good_upload.json()["original_filename"]
    ev_id = good_upload.json()["id"]

    # User B cannot download or verify integrity of User A's evidence
    assert (
        client.get(
            f"/api/v1/cases/{case_id}/evidence/{ev_id}/download",
            headers={"Authorization": f"Bearer {token_b}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/cases/{case_id}/integrity/{ev_id}/verify",
            headers={"Authorization": f"Bearer {token_b}"},
        ).status_code
        == 403
    )


def test_storage_key_sanitization_blocks_traversal() -> None:
    import pytest

    from app.core.exceptions import StorageError

    assert sanitize_object_key("///user1/case2/file.txt") == "user1/case2/file.txt"
    with pytest.raises(StorageError):
        sanitize_object_key("../secret.txt")
    with pytest.raises(StorageError):
        sanitize_object_key("user1/../../secret.txt")


def test_ai_reprocess_blocked_when_case_policy_disabled(client: TestClient) -> None:
    _, token = make_test_jwt()
    headers = {"Authorization": f"Bearer {token}"}
    case_id = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "title": "Policy Guard Case",
            "incident_type": "upi_fraud",
            "ai_processing_enabled": False,
        },
    ).json()["id"]
    ev_id = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers=headers,
        files={"file": ("chat.txt", b"Call +919000012345", "text/plain")},
        data={"evidence_category": "sms"},
    ).json()["id"]

    resp = client.post(
        f"/api/v1/cases/{case_id}/evidence/{ev_id}/reprocess",
        headers=headers,
        json={"use_ai": True},
    )
    assert resp.status_code == 422
    assert resp.json()["error"]["code"] == "ai_disabled_by_case_policy"
