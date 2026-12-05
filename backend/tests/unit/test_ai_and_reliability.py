from __future__ import annotations

import json
import logging
from contextlib import contextmanager
from types import SimpleNamespace

from fastapi.testclient import TestClient
from google.genai import errors as genai_errors

from app.core.config import Settings
from app.services.ai import gemini_extractor
from tests.conftest import make_test_jwt


def _test_settings(api_key: str = "") -> Settings:
    return Settings(
        APP_ENV="test",
        APP_SECRET_KEY="x" * 32,
        DATABASE_URL="sqlite:///./unused.db",
        USE_LOCAL_PRIVATE_STORAGE=True,
        GEMINI_API_KEY=api_key,
    )


def test_gemini_policy_unavailable_and_invalid_json_fail_safely(monkeypatch) -> None:
    # 1. Case policy disabled
    res_policy = gemini_extractor.extract_with_gemini(
        settings=_test_settings("fake-key"),
        case_ai_enabled=False,
        run_ai=True,
        text_content="Call +919000012345",
    )
    assert res_policy.status == "disabled_by_policy"

    # 2. Missing API key
    res_unavail = gemini_extractor.extract_with_gemini(
        settings=_test_settings(""),
        case_ai_enabled=True,
        run_ai=True,
        text_content="Call +919000012345",
    )
    assert res_unavail.status == "unavailable"

    # 3. Mocked invalid JSON from Gemini fails cleanly without fabricating outputs
    class _BrokenModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text="{not-valid-json")

    class _BrokenClient:
        def __init__(self, **_kwargs):
            self.models = _BrokenModels()

    monkeypatch.setattr(gemini_extractor.genai, "Client", _BrokenClient)
    res_invalid = gemini_extractor.extract_with_gemini(
        settings=_test_settings("fake-key"),
        case_ai_enabled=True,
        run_ai=True,
        text_content="Call +919000012345",
    )
    assert res_invalid.status == "failed"
    assert res_invalid.error_code == "invalid_ai_schema"
    assert res_invalid.payload is None

    # 4. Valid schema-compliant JSON response parses cleanly
    valid_payload = json.dumps(
        {
            "ocr_transcription": "",
            "entities": [
                {
                    "entity_type": "phone",
                    "raw_value": "+91 90000 44444",
                    "source_snippet": "Call +91 90000 44444",
                    "source_reference": "Line 1",
                    "model_confidence_label": "high",
                }
            ],
            "timeline_events": [],
        }
    )

    class _ValidModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text=valid_payload)

    class _ValidClient:
        def __init__(self, **_kwargs):
            self.models = _ValidModels()

    monkeypatch.setattr(gemini_extractor.genai, "Client", _ValidClient)
    res_ok = gemini_extractor.extract_with_gemini(
        settings=_test_settings("fake-key"),
        case_ai_enabled=True,
        run_ai=True,
        text_content="Call +91 90000 44444",
    )
    assert res_ok.status == "completed"
    assert res_ok.payload is not None
    assert len(res_ok.payload.entities) == 1


def test_integrity_detects_tampered_storage_bytes(client: TestClient, isolated_env) -> None:
    _, token = make_test_jwt()
    headers = {"Authorization": f"Bearer {token}"}
    case_id = client.post(
        "/api/v1/cases",
        headers=headers,
        json={"title": "Tamper Detection Case", "incident_type": "bank_fraud"},
    ).json()["id"]

    ev = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers=headers,
        files={"file": ("sms.txt", b"Original bank alert +919000055555", "text/plain")},
        data={"evidence_category": "sms"},
    ).json()

    # Simulate underlying storage modification outside API
    storage_root = isolated_env / "private_storage"
    stored_files = list(storage_root.rglob("*.txt"))
    assert len(stored_files) == 1
    stored_files[0].write_bytes(b"Modified content after intake")

    verify_resp = client.post(
        f"/api/v1/cases/{case_id}/integrity/{ev['id']}/verify",
        headers=headers,
    )
    assert verify_resp.status_code == 200
    assert verify_resp.json()["latest_verification"]["verification_status"] == "mismatch"


@contextmanager
def _capture_gemini_logs(caplog):
    # Attach caplog's handler directly because configure_logging sets propagate=False.
    gemini_logger = gemini_extractor.logger
    gemini_logger.addHandler(caplog.handler)
    try:
        with caplog.at_level(logging.WARNING, logger="sakshyasetu.ai.gemini"):
            yield
    finally:
        gemini_logger.removeHandler(caplog.handler)


def test_gemini_provider_api_error_captures_sanitized_diagnostics(
    monkeypatch, caplog
) -> None:
    fake_secret = "AIzaSyFakeSecretValueForRedactionCheck123"
    fake_jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signaturepart"
    evidence_snippet = "Confidential victim note referencing UTR9988776655"

    class _FailingModels:
        def generate_content(self, **_kwargs):
            raise genai_errors.ClientError(
                404,
                {
                    "error": {
                        "code": 404,
                        "status": "NOT_FOUND",
                        "message": (
                            f"Model gemini-2.5-flash not found for key={fake_secret} "
                            f"Bearer {fake_jwt} x-goog-api-key: {fake_secret} "
                            f"input: {evidence_snippet}"
                        ),
                    }
                },
            )

    class _FailingClient:
        def __init__(self, **_kwargs):
            self.models = _FailingModels()

    monkeypatch.setattr(gemini_extractor.genai, "Client", _FailingClient)

    settings = _test_settings(fake_secret)
    assert settings.GEMINI_MODEL == "gemini-3.5-flash-lite"

    with _capture_gemini_logs(caplog):
        res = gemini_extractor.extract_with_gemini(
            settings=settings,
            case_ai_enabled=True,
            run_ai=True,
            text_content=evidence_snippet,
        )

    assert res.status == "failed"
    assert res.payload is None
    assert res.error_code == "ai_provider_error"
    assert res.error_message is not None
    assert "404/NOT_FOUND" in res.error_message
    assert fake_secret not in res.error_message
    assert fake_jwt not in res.error_message
    assert evidence_snippet not in res.error_message

    matching = [r for r in caplog.records if r.message == "Gemini request failed safely"]
    assert len(matching) == 1
    meta = matching[0].meta
    assert meta["model"] == "gemini-3.5-flash-lite"
    assert meta["exception_type"] == "ClientError"
    assert meta["http_status"] == 404
    assert meta["provider_error_code"] == "NOT_FOUND"
    assert "Model gemini-2.5-flash not found" in meta["sanitized_message"]
    assert fake_secret not in meta["sanitized_message"]
    assert fake_jwt not in meta["sanitized_message"]
    assert evidence_snippet not in meta["sanitized_message"]


def test_gemini_unexpected_exception_fails_safely_without_leaking_details(
    monkeypatch, caplog
) -> None:
    fake_secret = "AIzaSyAnotherSecretValueForUnitTesting999"
    evidence_snippet = "Sensitive WhatsApp chat +91 90000 11122"

    class _TimeoutModels:
        def generate_content(self, **_kwargs):
            raise TimeoutError(f"Socket timeout calling upstream key={fake_secret}")

    class _TimeoutClient:
        def __init__(self, **_kwargs):
            self.models = _TimeoutModels()

    monkeypatch.setattr(gemini_extractor.genai, "Client", _TimeoutClient)

    with _capture_gemini_logs(caplog):
        res = gemini_extractor.extract_with_gemini(
            settings=_test_settings(fake_secret),
            case_ai_enabled=True,
            run_ai=True,
            text_content=evidence_snippet,
        )

    assert res.status == "failed"
    assert res.error_code == "ai_provider_error"
    assert res.error_message == "External Gemini API call could not be completed (TimeoutError)."

    matching = [r for r in caplog.records if r.message == "Gemini request failed safely"]
    assert len(matching) == 1
    meta = matching[0].meta
    assert meta["exception_type"] == "TimeoutError"
    assert meta["http_status"] is None
    assert meta["provider_error_code"] is None
    assert "[REDACTED]" in meta["sanitized_message"]
    assert fake_secret not in meta["sanitized_message"]
