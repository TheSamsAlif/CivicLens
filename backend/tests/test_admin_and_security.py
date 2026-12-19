from fastapi.testclient import TestClient

from app.models import User
from tests.conftest import auth_headers, register_citizen


def test_citizen_cannot_access_admin_endpoints(client: TestClient):
    _, citizen_headers = register_citizen(client, "regular@civiclens.org")
    assert client.get("/api/v1/admin/issues", headers=citizen_headers).status_code == 403
    assert client.get("/api/v1/admin/users", headers=citizen_headers).status_code == 403
    assert client.get("/api/v1/admin/audit-logs", headers=citizen_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/categories",
            headers=citizen_headers,
            json={"slug": "drainage", "name_en": "Drainage"},
        ).status_code
        == 403
    )


def test_admin_status_workflow_and_audit_logs(client: TestClient, admin_user: User):
    _, citizen_headers = register_citizen(client, "reporter@civiclens.org")
    admin_headers = auth_headers(client, admin_user.email, "AdminPass123!")

    # Create primary issue
    primary = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Unlit streetlight on Gulshan Ave",
            "description": "Three consecutive poles have been dark since Tuesday.",
            "category_slug": "streetlight",
            "latitude": 23.7925,
            "longitude": 90.4078,
        },
    ).json()

    # Invalid direct jump submitted -> resolved must fail
    bad_jump = client.patch(
        f"/api/v1/admin/issues/{primary['id']}/status",
        headers=admin_headers,
        json={"new_status": "resolved"},
    )
    assert bad_jump.status_code == 409
    assert bad_jump.json()["error"]["code"] == "INVALID_STATUS_TRANSITION"

    # Valid workflow: submitted -> under_review -> verified -> in_progress -> resolved
    for target in ("under_review", "verified", "in_progress", "resolved"):
        resp = client.patch(
            f"/api/v1/admin/issues/{primary['id']}/status",
            headers=admin_headers,
            json={"new_status": target, "reason": f"Moved to {target} by admin."},
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["complaint_status"] == target

    # Record and review an AI detection result
    ai_resp = client.post(
        f"/api/v1/admin/issues/{primary['id']}/ai-results",
        headers=admin_headers,
        json={
            "model_version": "yolov8m-test-v0.1",
            "predicted_category": "streetlight",
            "confidence_score": 0.87,
            "suggested_severity": "medium",
            "bounding_boxes": [{"label": "lamp_head", "confidence": 0.87}],
            "inference_ms": 140,
        },
    )
    assert ai_resp.status_code == 201
    result_id = ai_resp.json()["id"]

    review_resp = client.patch(
        f"/api/v1/admin/ai-results/{result_id}/review",
        headers=admin_headers,
        json={"decision": "confirmed", "notes": "Verified visually."},
    )
    assert review_resp.status_code == 200
    assert review_resp.json()["review_decision"] == "confirmed"

    # Verify rejected/duplicate require reason & duplicate_of_issue_id
    secondary = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Dark streetlamps Gulshan Ave duplicate",
            "description": "Same unlit poles near Road 45.",
            "category_slug": "streetlight",
            "latitude": 23.7926,
            "longitude": 90.4079,
        },
    ).json()

    missing_reason = client.patch(
        f"/api/v1/admin/issues/{secondary['id']}/status",
        headers=admin_headers,
        json={"new_status": "rejected"},
    )
    assert missing_reason.status_code == 422

    dup_ok = client.patch(
        f"/api/v1/admin/issues/{secondary['id']}/status",
        headers=admin_headers,
        json={
            "new_status": "duplicate",
            "reason": "Matches primary Gulshan Ave streetlight report.",
            "duplicate_of_issue_id": primary["id"],
        },
    )
    assert dup_ok.status_code == 200
    assert dup_ok.json()["duplicate_of_issue_id"] == primary["id"]

    # Audit log recorded every admin action
    logs = client.get("/api/v1/admin/audit-logs", headers=admin_headers)
    assert logs.status_code == 200
    assert len(logs.json()) >= 6
