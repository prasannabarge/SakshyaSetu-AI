from __future__ import annotations

import hashlib
import io

from fastapi.testclient import TestClient
from PIL import Image

from tests.conftest import make_test_jwt


def test_full_evidence_intelligence_timeline_graph_integrity_and_pdf_flow(
    client: TestClient,
) -> None:
    _, token = make_test_jwt()
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create case (AI disabled by default)
    case_resp = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "title": "Synthetic Cyber Fraud Investigation",
            "incident_type": "upi_fraud",
            "description": "Multi-evidence synthetic flow verification",
            "retention_policy": "standard_90d",
            "ai_processing_enabled": False,
        },
    )
    assert case_resp.status_code == 201
    case_id = case_resp.json()["id"]

    # 2. Upload WhatsApp chat export (.txt)
    chat_text = (
        b"[14/03/2026, 10:15:00 AM] Support Desk: Send Rs. 4,500 to verify.desk@okicici "
        b"or call +91 90000 33333.\n"
        b"[14/03/2026, 10:20:00 AM] Complainant: Paid INR 4500 UTR: UTR998811223344 via "
        b"https://refund-portal.example.com/?utm_campaign=test\n"
        b"Undated note mentioning A/C XXXX1234 and support@refund-portal.example.com\n"
    )
    expected_sha = hashlib.sha256(chat_text).hexdigest()

    up_txt = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers=headers,
        files={"file": ("whatsapp_chat.txt", chat_text, "text/plain")},
        data={"evidence_category": "whatsapp_chat", "run_ai": "false"},
    )
    assert up_txt.status_code == 201
    ev_txt = up_txt.json()
    assert ev_txt["sha256_hash"] == expected_sha
    assert ev_txt["processing_status"] == "completed"

    # 3. Upload CSV bank statement with overlapping phone + full account number (candidate match!)
    csv_bytes = (
        b"Date,Narration,Amount,Reference\n"
        b"2026-03-14 10:21:00,UPI Transfer to verify.desk@okicici A/C 998877661234,"
        b"4500,UTR998811223344\n"
    )
    up_csv = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers=headers,
        files={"file": ("statement.csv", csv_bytes, "text/csv")},
        data={"evidence_category": "bank_statement", "run_ai": "false"},
    )
    assert up_csv.status_code == 201

    # 4. Upload PNG screenshot (gracefully handles unavailable Tesseract without crashing)
    img_buf = io.BytesIO()
    Image.new("RGB", (120, 80), color=(240, 240, 240)).save(img_buf, format="PNG")
    up_img = client.post(
        f"/api/v1/cases/{case_id}/evidence",
        headers=headers,
        files={"file": ("receipt.png", img_buf.getvalue(), "image/png")},
        data={"evidence_category": "screenshot", "run_ai": "false"},
    )
    assert up_img.status_code == 201

    # 5. Inspect extracted entities, traceability, and human verification
    entities_resp = client.get(f"/api/v1/cases/{case_id}/entities", headers=headers)
    assert entities_resp.status_code == 200
    entities = entities_resp.json()["items"]
    assert len(entities) >= 5
    upi_entities = [e for e in entities if e["entity_type"] == "upi_id"]
    assert len(upi_entities) >= 2
    assert any(e["resolution_status"] == "resolved_duplicate" for e in upi_entities)
    # Candidate duplicate check on masked vs full bank account ending in 1234
    acct_entities = [e for e in entities if e["entity_type"] == "bank_account"]
    assert any(e["resolution_status"] == "candidate_duplicate" for e in acct_entities)

    target_id = upi_entities[0]["id"]
    verify_ent = client.patch(
        f"/api/v1/cases/{case_id}/entities/{target_id}",
        headers=headers,
        json={"human_verification_status": "verified"},
    )
    assert verify_ent.status_code == 200
    assert verify_ent.json()["human_verification_status"] == "verified"

    # 6. Timeline ordering & precision separation
    tl_resp = client.get(f"/api/v1/cases/{case_id}/timeline", headers=headers)
    assert tl_resp.status_code == 200
    tl_items = tl_resp.json()["items"]
    assert len(tl_items) >= 3
    precisions = {item["timestamp_precision"] for item in tl_items}
    assert "explicit" in precisions

    # 7. Relationship graph with explainable supporting_basis
    graph_resp = client.get(f"/api/v1/cases/{case_id}/graph", headers=headers)
    assert graph_resp.status_code == 200
    graph = graph_resp.json()
    assert graph["summary"]["node_count"] >= 5
    assert graph["summary"]["edge_count"] >= 5
    assert all(edge["supporting_basis"] for edge in graph["edges"])

    # 8. Integrity verification
    int_resp = client.post(
        f"/api/v1/cases/{case_id}/integrity/{ev_txt['id']}/verify",
        headers=headers,
    )
    assert int_resp.status_code == 200
    assert int_resp.json()["latest_verification"]["verification_status"] == "matched"
    assert int_resp.json()["latest_verification"]["verified_sha256"] == expected_sha

    # 9. PDF report generation & authenticated binary download
    rep_resp = client.post(
        f"/api/v1/cases/{case_id}/reports",
        headers=headers,
        json={"report_title": "Synthetic Verification Report"},
    )
    assert rep_resp.status_code == 201
    report_id = rep_resp.json()["id"]

    dl_resp = client.get(
        f"/api/v1/cases/{case_id}/reports/{report_id}/download",
        headers=headers,
    )
    assert dl_resp.status_code == 200
    assert dl_resp.headers["content-type"] == "application/pdf"
    assert dl_resp.content.startswith(b"%PDF-")
