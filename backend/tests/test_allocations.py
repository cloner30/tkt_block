import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_allocation(
    client: AsyncClient,
    admin_headers: dict,
    sample_block: dict,
    sample_agent: dict,
):
    payload = {
        "block_id": sample_block["block_id"],
        "agent_id": sample_agent["agent_id"],
        "seats_allocated": 10,
        "hold_from_date": "2026-11-01",
        "hold_until_date": "2026-11-30",
    }
    response = await client.post("/api/allocations/add", json=payload, headers=admin_headers)
    assert response.status_code == 201
    assert response.json()["seats_allocated"] == 10


@pytest.mark.asyncio
async def test_allocation_exceeds_available_seats(
    client: AsyncClient,
    admin_headers: dict,
    sample_block: dict,
    sample_agent: dict,
):
    payload = {
        "block_id": sample_block["block_id"],
        "agent_id": sample_agent["agent_id"],
        "seats_allocated": 100,
        "hold_from_date": "2026-11-01",
        "hold_until_date": "2026-11-30",
    }
    response = await client.post("/api/allocations/add", json=payload, headers=admin_headers)
    assert response.status_code == 400
    assert "available" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_duplicate_allocation_rejected(
    client: AsyncClient,
    admin_headers: dict,
    sample_block: dict,
    sample_agent: dict,
):
    payload = {
        "block_id": sample_block["block_id"],
        "agent_id": sample_agent["agent_id"],
        "seats_allocated": 5,
        "hold_from_date": "2026-11-01",
        "hold_until_date": "2026-11-30",
    }
    first = await client.post("/api/allocations/add", json=payload, headers=admin_headers)
    assert first.status_code == 201

    second = await client.post("/api/allocations/add", json=payload, headers=admin_headers)
    assert second.status_code == 400
