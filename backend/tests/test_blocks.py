import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_block(client: AsyncClient, admin_headers: dict, sample_block: dict):
    assert sample_block["block_id"].startswith("BLK")
    assert sample_block["status"] == "ACTIVE"
    assert sample_block["total_seats"] == 50


@pytest.mark.asyncio
async def test_list_blocks(client: AsyncClient, admin_headers: dict, sample_block: dict):
    response = await client.get("/api/blocks/list", headers=admin_headers)
    assert response.status_code == 200
    blocks = response.json()
    assert len(blocks) == 1
    assert blocks[0]["block_id"] == sample_block["block_id"]


@pytest.mark.asyncio
async def test_update_block(client: AsyncClient, admin_headers: dict, sample_block: dict):
    block_id = sample_block["block_id"]
    response = await client.put(
        f"/api/blocks/{block_id}/update",
        json={"total_seats": 60, "minimum_selling_price": 5500},
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["total_seats"] == 60


@pytest.mark.asyncio
async def test_close_block(client: AsyncClient, admin_headers: dict, sample_block: dict):
    block_id = sample_block["block_id"]
    response = await client.delete(f"/api/blocks/{block_id}", headers=admin_headers)
    assert response.status_code == 200

    get_resp = await client.get(f"/api/blocks/{block_id}", headers=admin_headers)
    assert get_resp.json()["status"] == "CLOSED"


@pytest.mark.asyncio
async def test_cannot_update_closed_block(
    client: AsyncClient, admin_headers: dict, sample_block: dict
):
    block_id = sample_block["block_id"]
    await client.delete(f"/api/blocks/{block_id}", headers=admin_headers)

    response = await client.put(
        f"/api/blocks/{block_id}/update",
        json={"total_seats": 70},
        headers=admin_headers,
    )
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_create_block_rejects_invalid_airline(
    client: AsyncClient, admin_headers: dict, sample_block: dict
):
    payload = {
        "airline": "Unknown Air",
        "route": "Mumbai-Chennai",
        "departure_city": "Mumbai",
        "arrival_city": "Chennai",
        "outbound_date": "2026-12-02",
        "outbound_routing": "DIRECT",
        "outbound_departure_time": "08:00:00",
        "outbound_arrival_time": "10:00:00",
        "outbound_flight_no": "UA100",
        "minimum_selling_price": 5000,
        "total_seats": 50,
    }
    response = await client.post("/api/blocks/add", json=payload, headers=admin_headers)
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_list_blocks_by_airline(
    client: AsyncClient, admin_headers: dict, sample_block: dict, sample_airline: dict
):
    response = await client.get(
        f"/api/blocks/list?airline={sample_airline['airline_name']}",
        headers=admin_headers,
    )
    assert response.status_code == 200
    blocks = response.json()
    assert len(blocks) == 1
    assert blocks[0]["airline"] == sample_airline["airline_name"]


@pytest.mark.asyncio
async def test_duplicate_block_rejected(client: AsyncClient, admin_headers: dict, sample_block: dict):
    payload = {
        "airline": "Test Air",
        "route": "Mumbai-Delhi",
        "departure_city": "Mumbai",
        "arrival_city": "Delhi",
        "outbound_date": "2026-12-01",
        "outbound_routing": "DIRECT",
        "outbound_departure_time": "08:00:00",
        "outbound_arrival_time": "10:00:00",
        "outbound_flight_no": "TA101",
        "minimum_selling_price": 5000,
        "total_seats": 40,
    }
    response = await client.post("/api/blocks/add", json=payload, headers=admin_headers)
    assert response.status_code == 409
