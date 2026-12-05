from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import make_test_jwt


def test_case_lifecycle_and_dashboard_summary(client: TestClient) -> None:
    _, token = make_test_jwt()
    headers = {"Authorization": f"Bearer {token}"}

    # Empty dashboard initially
    dash_empty = client.get("/api/v1/dashboard/summary", headers=headers)
    assert dash_empty.status_code == 200
    assert dash_empty.json()["total_cases"] == 0

    # Create a case
    create_resp = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "title": "Synthetic UPI Impersonation Case",
            "incident_type": "upi_fraud",
            "description": "Synthetic verification scenario",
            "retention_policy": "standard_90d",
            "ai_processing_enabled": False,
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    case_id = created["id"]
    case_number = created["case_number"]
    assert case_number.startswith("SS-")
    assert created["ai_processing_enabled"] is False

    # List and filter
    list_resp = client.get("/api/v1/cases?search=Impersonation", headers=headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()["items"]) == 1

    # Update metadata
    patch_resp = client.patch(
        f"/api/v1/cases/{case_id}",
        headers=headers,
        json={"status": "in_review", "title": "Updated UPI Case Title"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["status"] == "in_review"
    assert patch_resp.json()["title"] == "Updated UPI Case Title"

    # Dashboard reflects created case and audit events
    dash_full = client.get("/api/v1/dashboard/summary", headers=headers)
    assert dash_full.status_code == 200
    assert dash_full.json()["total_cases"] == 1
    assert len(dash_full.json()["recent_activity"]) >= 2

    # Audit endpoint
    audit_resp = client.get(f"/api/v1/cases/{case_id}/audit", headers=headers)
    assert audit_resp.status_code == 200
    actions = [item["action"] for item in audit_resp.json()["items"]]
    assert "case.create" in actions
    assert "case.update" in actions

    # Retention check mismatch blocks deletion
    bad_del = client.request(
        "DELETE",
        f"/api/v1/cases/{case_id}",
        headers=headers,
        json={"confirm_case_number": "WRONG-NUMBER"},
    )
    assert bad_del.status_code == 422

    # Matching case number allows deletion
    good_del = client.request(
        "DELETE",
        f"/api/v1/cases/{case_id}",
        headers=headers,
        json={"confirm_case_number": case_number},
    )
    assert good_del.status_code == 204
