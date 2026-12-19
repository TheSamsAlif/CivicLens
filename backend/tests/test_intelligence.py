import io

from fastapi.testclient import TestClient
from PIL import Image

from app.models import User
from tests.conftest import auth_headers, register_citizen


def _png_bytes(color=(20, 184, 166)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=color).save(buf, format="PNG")
    return buf.getvalue()


def test_duplicate_detection_never_auto_merges(client: TestClient, admin_user: User):
    _, citizen_headers = register_citizen(client, "dup_check@civiclens.org")
    admin_headers = auth_headers(client, admin_user.email, "AdminPass123!")

    img_bytes = _png_bytes()

    i1 = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Mirpur 10 pothole report one",
            "description": "Deep pothole near metro exit gate.",
            "category_slug": "pothole",
            "latitude": 23.8069,
            "longitude": 90.3687,
            "zone": "DNCC Zone 4",
            "address_text": "Mirpur 10 roundabout",
        },
    ).json()
    client.post(
        f"/api/v1/issues/{i1['id']}/images",
        headers=citizen_headers,
        files={"file": ("a.png", img_bytes, "image/png")},
    )

    i2 = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Mirpur 10 pothole report two",
            "description": "Same pothole blocking left lane.",
            "category_slug": "pothole",
            "latitude": 23.8071,
            "longitude": 90.3688,
            "zone": "DNCC Zone 4",
            "address_text": "Mirpur 10 roundabout",
        },
    ).json()
    client.post(
        f"/api/v1/issues/{i2['id']}/images",
        headers=citizen_headers,
        files={"file": ("b.png", img_bytes, "image/png")},
    )

    # Citizen blocked from admin duplicate queue
    assert (
        client.get(f"/api/v1/intelligence/issues/{i1['id']}/duplicates", headers=citizen_headers).status_code
        == 403
    )

    resp = client.get(f"/api/v1/intelligence/issues/{i1['id']}/duplicates", headers=admin_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["auto_merged"] is False
    assert len(body["candidates"]) == 1
    assert body["candidates"][0]["candidate_issue_id"] == i2["id"]
    assert body["candidates"][0]["breakdown"]["image_method"] == "sha256_exact"
    assert body["candidates"][0]["requires_admin_review"] is True


def test_explainable_priority_scoring(client: TestClient, admin_user: User):
    _, citizen_headers = register_citizen(client, "priority@civiclens.org")
    admin_headers = auth_headers(client, admin_user.email, "AdminPass123!")

    issue = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Severe waterlogging Farmgate",
            "description": "Flooded intersection causing bus delays.",
            "category_slug": "waterlogging",
            "latitude": 23.7573,
            "longitude": 90.3897,
            "zone": "DNCC Zone 5",
            "address_text": "Farmgate bus stand",
            "severity_level": "critical",
        },
    ).json()

    resp = client.get(f"/api/v1/intelligence/issues/{issue['id']}/priority", headers=admin_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert 0 <= body["priority_score"] <= 100
    assert "NOT an official emergency assessment" in body["disclaimer"]
    assert body["breakdown"]["category_weight"]["category"] == "waterlogging"
    assert body["breakdown"]["geo_context_bonus"]["major_corridor_match"] is True


def test_bangla_and_english_assistant(client: TestClient):
    _, headers = register_citizen(client, "assistant@civiclens.org")

    en_resp = client.post(
        "/api/v1/intelligence/assistant/chat",
        headers=headers,
        json={"message": "How do I report a pothole?", "language": "en"},
    )
    assert en_resp.status_code == 200
    assert en_resp.json()["language"] == "en"
    assert en_resp.json()["matched_documentation"] is True

    bn_resp = client.post(
        "/api/v1/intelligence/assistant/chat",
        headers=headers,
        json={"message": "আমি কিভাবে সমস্যা রিপোর্ট করব?"},
    )
    assert bn_resp.status_code == 200
    assert bn_resp.json()["language"] == "bn"
    assert "সমস্যা রিপোর্ট" in bn_resp.json()["answer"]


def test_real_city_insights(client: TestClient, admin_user: User):
    _, citizen_headers = register_citizen(client, "insights@civiclens.org")
    admin_headers = auth_headers(client, admin_user.email, "AdminPass123!")

    issue = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Garbage pile near Banani",
            "description": "Overflowing waste near road 11.",
            "category_slug": "garbage",
            "latitude": 23.7937,
            "longitude": 90.4043,
            "zone": "DNCC Zone 3",
        },
    ).json()

    # Transition once so real processing time sample is recorded
    client.patch(
        f"/api/v1/admin/issues/{issue['id']}/status",
        headers=admin_headers,
        json={"new_status": "under_review", "reason": "Triaged by officer."},
    )

    resp = client.get("/api/v1/intelligence/insights", headers=admin_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["total_records_analyzed"] == 1
    assert body["top_categories"][0]["category"] == "Garbage Accumulation"
    assert body["processing_time"]["sample_size"] == 1
    assert body["processing_time"]["average_hours_to_first_admin_action"] is not None
    assert "do not prove causation" in body["disclaimer"]
