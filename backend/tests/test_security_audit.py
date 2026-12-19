from app.api.v1.admin import _csv_safe


def test_csv_formula_injection_sanitized():
    assert _csv_safe("=SUM(A1:A2)") == "'=SUM(A1:A2)"
    assert _csv_safe("+cmd|' /C calc'!A0") == "'+cmd|' /C calc'!A0"
    assert _csv_safe("-1+1") == "'-1+1"
    assert _csv_safe("@import") == "'@import"
    assert _csv_safe("Normal Dhaka Road") == "Normal Dhaka Road"


def test_security_headers_present(client):
    resp = client.get("/api/v1/healthz")
    assert resp.status_code == 200
    assert resp.headers["x-content-type-options"] == "nosniff"
    assert resp.headers["x-frame-options"] == "DENY"
    assert resp.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "permissions-policy" in resp.headers
