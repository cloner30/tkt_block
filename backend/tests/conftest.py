import os

os.environ.setdefault("ENVIRONMENT", "development")
os.environ.setdefault(
    "MONGODB_URL",
    os.getenv("MONGODB_URL", "mongodb://localhost:27017/tkt_block_test"),
)
os.environ.setdefault(
    "JWT_SECRET",
    "test-jwt-secret-for-ci-only-minimum-32-chars",
)
os.environ.setdefault("ADMIN_USERNAME", "admin")
os.environ.setdefault("ADMIN_PASSWORD", "TestAdmin123!")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:5173")

import pytest
from httpx import ASGITransport, AsyncClient
from motor.motor_asyncio import AsyncIOMotorClient

from app.config import settings
from app.database import init_db
from app.factory import create_app
from app.models import Allocation, FlightBlock


@pytest.fixture
def test_app():
    return create_app(enable_expiry_loop=False)


@pytest.fixture(autouse=True)
async def reset_database():
    client = AsyncIOMotorClient(settings.mongodb_url)
    db = client.get_default_database()
    await client.drop_database(db.name)
    await init_db()
    yield
    await client.drop_database(db.name)
    client.close()


@pytest.fixture
async def client(test_app):
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.fixture
async def admin_headers(client: AsyncClient):
    response = await client.post(
        "/api/auth/login",
        json={"username": settings.admin_username, "password": settings.admin_password},
    )
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
async def sample_airline(client: AsyncClient, admin_headers: dict):
    payload = {"airline_name": "Test Air"}
    response = await client.post("/api/airlines/add", json=payload, headers=admin_headers)
    assert response.status_code == 201
    return response.json()


@pytest.fixture
async def sample_block(client: AsyncClient, admin_headers: dict, sample_airline: dict):
    payload = {
        "airline": "Test Air",
        "route": "Mumbai-Delhi",
        "departure_city": "Mumbai",
        "arrival_city": "Delhi",
        "outbound_date": "2026-12-01",
        "outbound_routing": "DIRECT",
        "outbound_departure_time": "08:00:00",
        "outbound_arrival_time": "10:00:00",
        "outbound_flight_no": "TA100",
        "minimum_selling_price": 5000,
        "total_seats": 50,
    }
    response = await client.post("/api/blocks/add", json=payload, headers=admin_headers)
    assert response.status_code == 201
    return response.json()


@pytest.fixture
async def sample_agent(client: AsyncClient, admin_headers: dict):
    payload = {
        "agent_name": "Test Agent",
        "city": "Mumbai",
        "phone": "+91-9999999999",
        "email": "agent@example.com",
    }
    response = await client.post("/api/agents/add", json=payload, headers=admin_headers)
    assert response.status_code == 201
    return response.json()
