import io

from fastapi.testclient import TestClient
from PIL import Image

from tests.conftest import register_citizen


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=(20, 184, 166))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_create_list_and_edit_own_issue(client: TestClient):
    _, headers_a = register_citizen(client, "citizen_a@civiclens.org", "Citizen A")
    _, headers_b = register_citizen(client, "citizen_b@civiclens.org", "Citizen B")

    create_resp = client.post(
        "/api/v1/issues",
        headers=headers_a,
        json={
            "title": "Deep pothole near Mirpur 10",
            "description": "Large crater blocking left lane near the roundabout.",
            "category_slug": "pothole",
            "latitude": 23.8069,
            "longitude": 90.3687,
            "address_text": "Begum Rokeya Sarani, Mirpur 10",
            "city_code": "DAC",
            "zone": "DNCC Zone 4",
            "ward": "Ward 14",
            "severity_level": "high",
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    issue = create_resp.json()
    issue_id = issue["id"]
    assert issue["complaint_status"] == "submitted"
    assert issue["verification_status"] == "unverified"
    assert len(issue["status_history"]) == 1

    # Citizen A sees their issue in paginated list
    my_resp = client.get("/api/v1/issues/my?page=1&page_size=10&category=pothole", headers=headers_a)
    assert my_resp.status_code == 200
    assert my_resp.json()["total"] == 1

    # Citizen B CANNOT view or modify Citizen A's issue
    assert client.get(f"/api/v1/issues/{issue_id}", headers=headers_b).status_code == 403
    assert (
        client.patch(
            f"/api/v1/issues/{issue_id}",
            headers=headers_b,
            json={"title": "Unauthorized edit attempt"},
        ).status_code
        == 403
    )

    # Citizen A can update their own issue while submitted
    patch_resp = client.patch(
        f"/api/v1/issues/{issue_id}",
        headers=headers_a,
        json={"severity_level": "critical"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["severity_level"] == "critical"

    # Notification was created for reporter on submission
    notifs = client.get("/api/v1/auth/notifications", headers=headers_a)
    assert notifs.status_code == 200
    assert len(notifs.json()) >= 1


def test_coordinate_and_category_validation(client: TestClient):
    _, headers = register_citizen(client, "validator@civiclens.org")

    bad_coords = client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Invalid latitude test",
            "description": "Testing coordinate bounds enforcement.",
            "category_slug": "pothole",
            "latitude": 120.0,
            "longitude": 90.3687,
        },
    )
    assert bad_coords.status_code == 422
    assert bad_coords.json()["error"]["code"] == "VALIDATION_ERROR"

    bad_cat = client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Unknown category test",
            "description": "Testing non-existent category slug handling.",
            "category_slug": "alien_landing",
            "latitude": 23.78,
            "longitude": 90.40,
        },
    )
    assert bad_cat.status_code == 400
    assert bad_cat.json()["error"]["code"] == "INVALID_CATEGORY"


def test_image_upload_validation(client: TestClient):
    _, headers = register_citizen(client, "uploader@civiclens.org")
    issue = client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Waterlogging at Dhanmondi 27",
            "description": "Standing water covering two lanes after rainfall.",
            "category_slug": "waterlogging",
            "latitude": 23.7565,
            "longitude": 90.3762,
        },
    ).json()

    # Valid PNG succeeds
    png_bytes = _make_png_bytes()
    ok_resp = client.post(
        f"/api/v1/issues/{issue['id']}/images",
        headers=headers,
        files={"file": ("flood.png", png_bytes, "image/png")},
    )
    assert ok_resp.status_code == 201, ok_resp.text
    assert ok_resp.json()["mime_type"] == "image/png"
    assert ok_resp.json()["width_px"] == 64

    # Disallowed content type rejected
    bad_mime = client.post(
        f"/api/v1/issues/{issue['id']}/images",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_mime.status_code == 415

    # Spoofed MIME with non-image bytes rejected
    spoofed = client.post(
        f"/api/v1/issues/{issue['id']}/images",
        headers=headers,
        files={"file": ("fake.png", b"not actually a png", "image/png")},
    )
    assert spoofed.status_code == 400
    assert spoofed.json()["error"]["code"] == "INVALID_IMAGE"


def test_nearby_geospatial_query(client: TestClient):
    _, headers = register_citizen(client, "geo@civiclens.org")
    # Close issue (~100m away)
    client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Garbage near Farmgate bridge",
            "description": "Overflowing waste pile blocking walkway.",
            "category_slug": "garbage",
            "latitude": 23.7573,
            "longitude": 90.3897,
        },
    )
    # Far issue (Uttara, >12km away)
    client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Traffic obstruction in Uttara",
            "description": "Debris stacked on Sector 7 service road.",
            "category_slug": "traffic",
            "latitude": 23.8696,
            "longitude": 90.3982,
        },
    )

    resp = client.get(
        "/api/v1/issues/nearby?latitude=23.7578&longitude=90.3901&radius_meters=500",
        headers=headers,
    )
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert "Farmgate" in items[0]["title"]
