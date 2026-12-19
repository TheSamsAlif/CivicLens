import io

from fastapi.testclient import TestClient
from PIL import Image

from tests.conftest import register_citizen


def _png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), color=(16, 185, 129)).save(buf, format="PNG")
    return buf.getvalue()


def test_complete_citizen_portal_workflow(client: TestClient):
    # 1. Register citizen
    user, headers = register_citizen(client, "portal_flow@civiclens.org", "Sadia Akter")
    other_user, other_headers = register_citizen(client, "other_citizen@civiclens.org", "Other User")
    assert user["id"] != other_user["id"]

    # 2. Update profile via PATCH /auth/me
    prof = client.patch(
        "/api/v1/auth/me",
        headers=headers,
        json={"full_name": "Sadia Chowdhury", "assigned_zone": "DNCC Zone 3 (Gulshan / Banani)"},
    )
    assert prof.status_code == 200
    assert prof.json()["full_name"] == "Sadia Chowdhury"
    assert prof.json()["role"] == "citizen"  # Role cannot be self-escalated

    # 3. Fetch categories
    cats = client.get("/api/v1/categories")
    assert cats.status_code == 200
    assert len(cats.json()) >= 5

    # 4. Submit report with Bangla description
    create = client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "মিরপুর ১০ গোলচত্বরের কাছে রাস্তার গর্ত",
            "description": "বাম লেনে বড় গর্ত তৈরি হয়েছে, মোটরসাইকেলের জন্য ঝুঁকিপূর্ণ।",
            "category_slug": "pothole",
            "latitude": 23.8069,
            "longitude": 90.3687,
            "address_text": "Mirpur 10 Roundabout, Dhaka",
            "zone": "DNCC Zone 4 (Mirpur)",
            "severity_level": "high",
        },
    )
    assert create.status_code == 201
    issue = create.json()
    issue_id = issue["id"]

    # 5. Upload photo evidence
    up = client.post(
        f"/api/v1/issues/{issue_id}/images",
        headers=headers,
        files={"file": ("pothole.png", _png_bytes(), "image/png")},
    )
    assert up.status_code == 201
    image_id = up.json()["id"]

    # 6. Reporter can download original image; other citizen is blocked (403)
    img_ok = client.get(f"/api/v1/issues/{issue_id}/images/{image_id}", headers=headers)
    assert img_ok.status_code == 200
    assert img_ok.headers["content-type"] == "image/png"

    img_forbidden = client.get(
        f"/api/v1/issues/{issue_id}/images/{image_id}",
        headers=other_headers,
    )
    assert img_forbidden.status_code == 403

    # 7. Track via My Reports and Issue Details
    my_list = client.get("/api/v1/issues/my", headers=headers)
    assert my_list.status_code == 200
    assert my_list.json()["total"] == 1
    assert my_list.json()["items"][0]["tracking_code"] == issue["tracking_code"]

    detail = client.get(f"/api/v1/issues/{issue_id}", headers=headers)
    assert detail.status_code == 200
    assert len(detail.json()["images"]) == 1
    assert len(detail.json()["status_history"]) == 1
