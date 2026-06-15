import pytest
from httpx import AsyncClient

from app.config import settings


@pytest.mark.asyncio
async def test_health(client: AsyncClient):
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json()["database"] == "connected"


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    response = await client.post(
        "/api/auth/login",
        json={"username": settings.admin_username, "password": settings.admin_password},
    )
    assert response.status_code == 200
    assert "access_token" in response.json()


@pytest.mark.asyncio
async def test_login_invalid_credentials(client: AsyncClient):
    response = await client.post(
        "/api/auth/login",
        json={"username": settings.admin_username, "password": "wrong-password"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_me_requires_auth(client: AsyncClient):
    response = await client.get("/api/auth/me")
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_me_returns_user(client: AsyncClient, admin_headers: dict):
    response = await client.get("/api/auth/me", headers=admin_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == settings.admin_username
    assert data["role"] == "ADMIN"


@pytest.mark.asyncio
async def test_change_password(client: AsyncClient, admin_headers: dict):
    response = await client.post(
        "/api/auth/change-password",
        json={
            "current_password": settings.admin_password,
            "new_password": "NewSecure123!",
        },
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["must_change_password"] is False

    login = await client.post(
        "/api/auth/login",
        json={"username": settings.admin_username, "password": "NewSecure123!"},
    )
    assert login.status_code == 200


@pytest.mark.asyncio
async def test_staff_cannot_access_users(client: AsyncClient, admin_headers: dict):
    create = await client.post(
        "/api/users/add",
        json={"username": "staff1", "password": "StaffPass123!", "role": "STAFF"},
        headers=admin_headers,
    )
    assert create.status_code == 201

    login = await client.post(
        "/api/auth/login",
        json={"username": "staff1", "password": "StaffPass123!"},
    )
    token = login.json()["access_token"]
    staff_headers = {"Authorization": f"Bearer {token}"}

    response = await client.get("/api/users/list", headers=staff_headers)
    assert response.status_code == 403
