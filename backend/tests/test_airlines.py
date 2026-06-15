import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_airline(client: AsyncClient, admin_headers: dict, sample_airline: dict):
    assert sample_airline["airline_id"].startswith("ALN")
    assert sample_airline["status"] == "ACTIVE"
    assert sample_airline["airline_name"] == "Test Air"


@pytest.mark.asyncio
async def test_list_airlines(client: AsyncClient, admin_headers: dict, sample_airline: dict):
    response = await client.get("/api/airlines/list", headers=admin_headers)
    assert response.status_code == 200
    airlines = response.json()
    assert len(airlines) == 1
    assert airlines[0]["airline_id"] == sample_airline["airline_id"]


@pytest.mark.asyncio
async def test_update_airline(client: AsyncClient, admin_headers: dict, sample_airline: dict):
    airline_id = sample_airline["airline_id"]
    response = await client.put(
        f"/api/airlines/{airline_id}/update",
        json={"airline_name": "Updated Air"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["airline_name"] == "Updated Air"


@pytest.mark.asyncio
async def test_deactivate_airline(client: AsyncClient, admin_headers: dict, sample_airline: dict):
    airline_id = sample_airline["airline_id"]
    response = await client.delete(f"/api/airlines/{airline_id}", headers=admin_headers)
    assert response.status_code == 200

    get_resp = await client.get(f"/api/airlines/{airline_id}", headers=admin_headers)
    assert get_resp.json()["status"] == "INACTIVE"


@pytest.mark.asyncio
async def test_duplicate_airline_name_rejected(
    client: AsyncClient, admin_headers: dict, sample_airline: dict
):
    response = await client.post(
        "/api/airlines/add",
        json={"airline_name": "Test Air"},
        headers=admin_headers,
    )
    assert response.status_code == 409
