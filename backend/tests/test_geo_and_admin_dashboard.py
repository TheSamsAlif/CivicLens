from fastapi.testclient import TestClient

from app.models import User
from tests.conftest import auth_headers, register_citizen


def test_geo_markers_heatmap_and_privacy(client: TestClient, admin_user: User):
    _, citizen_headers = register_citizen(client, "gis_user@civiclens.org", "Private Name")
    admin_headers = auth_headers(client, admin_user.email, "AdminPass123!")

    # Issue 1: valid coordinates, will be verified
    i1 = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Mirpur 10 waterlogging",
            "description": "Drainage overflow blocking lane.",
            "category_slug": "waterlogging",
            "latitude": 23.806945,
            "longitude": 90.368712,
            "zone": "DNCC Zone 4",
        },
    ).json()

    # Issue 2: valid coordinates, remains unverified
    client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Dhanmondi garbage pile",
            "description": "Waste uncollected for two days.",
            "category_slug": "garbage",
            "latitude": 23.756511,
            "longitude": 90.376288,
            "zone": "DSCC Zone 1",
        },
    )

    # Verify Issue 1
    client.patch(
        f"/api/v1/admin/issues/{i1['id']}/status",
        headers=admin_headers,
        json={"new_status": "verified", "reason": "Confirmed by officer."},
    )

    # Public markers must NOT expose reporter email/phone and must round coordinates
    markers_resp = client.get("/api/v1/geo/markers")
    assert markers_resp.status_code == 200
    body = markers_resp.json()
    assert body["count"] == 2
    assert "email" not in body["markers"][0]
    assert "reporter_id" not in body["markers"][0]
    assert body["markers"][0]["latitude"] == round(body["markers"][0]["latitude"], 4)

    # Heatmap: reported has 2, verified has 1
    hm_rep = client.get("/api/v1/geo/heatmap?mode=reported").json()
    hm_ver = client.get("/api/v1/geo/heatmap?mode=verified").json()
    assert hm_rep["total_points"] == 2
    assert hm_ver["total_points"] == 1
    assert "does not prove an area is dangerous" in hm_rep["disclaimer"]


def test_admin_overview_correction_and_csv_export(client: TestClient, admin_user: User):
    _, citizen_headers = register_citizen(client, "admin_flow@civiclens.org")
    admin_headers = auth_headers(client, admin_user.email, "AdminPass123!")

    # Citizen blocked from admin overview, export, correction
    assert client.get("/api/v1/admin/overview", headers=citizen_headers).status_code == 403
    assert client.get("/api/v1/admin/reports/export", headers=citizen_headers).status_code == 403

    issue = client.post(
        "/api/v1/issues",
        headers=citizen_headers,
        json={
            "title": "Streetlight dark near Gulshan 2",
            "description": "Lamp head completely broken.",
            "category_slug": "pothole",
            "latitude": 23.7925,
            "longitude": 90.4078,
            "zone": "DNCC Zone 3",
        },
    ).json()

    # Correct category & severity with explanation
    corr = client.patch(
        f"/api/v1/admin/issues/{issue['id']}/ai-correction",
        headers=admin_headers,
        json={
            "corrected_category_slug": "streetlight",
            "adjusted_severity": "high",
            "explanation": "Image shows broken lamp pole, not a pothole.",
        },
    )
    assert corr.status_code == 200
    assert corr.json()["category_slug"] == "streetlight"
    assert corr.json()["severity_level"] == "high"

    # Real overview KPIs
    ov = client.get("/api/v1/admin/overview", headers=admin_headers)
    assert ov.status_code == 200
    assert ov.json()["counts"]["total_submitted"] == 1
    assert ov.json()["category_distribution"][0]["category"] == "Broken Streetlights"

    # CSV export returns real CSV content
    csv_resp = client.get("/api/v1/admin/reports/export?category=streetlight", headers=admin_headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert issue["tracking_code"] in csv_resp.text
