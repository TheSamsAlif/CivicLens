from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_citizen


def test_health_check(client: TestClient):
    resp = client.get("/api/v1/healthz")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"


def test_register_login_and_me(client: TestClient):
    user, headers = register_citizen(client, "nafis@civiclens.org", "Nafis Rahman")
    assert user["role"] == "citizen"
    assert "issues:create" in user["permissions"]

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Duplicate",
            "email": "nafis@civiclens.org",
            "password": "StrongPassword123!",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_ALREADY_EXISTS"

    # Wrong password rejected
    bad = client.post(
        "/api/v1/auth/login",
        json={"email": "nafis@civiclens.org", "password": "WrongPassword!"},
    )
    assert bad.status_code == 401

    # Valid login works
    login_headers = auth_headers(client, "nafis@civiclens.org", "StrongPassword123!")
    me = client.get("/api/v1/auth/me", headers=login_headers)
    assert me.status_code == 200
    assert me.json()["email"] == "nafis@civiclens.org"
    assert headers["Authorization"]


def test_unauthenticated_access_blocked(client: TestClient):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/issues/my").status_code == 401
    assert client.get("/api/v1/admin/issues").status_code == 401
