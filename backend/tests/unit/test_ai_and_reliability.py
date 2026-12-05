from __future__ import annotations

import json
from types import SimpleNamespace

from fastapi.testclient import TestClient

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
