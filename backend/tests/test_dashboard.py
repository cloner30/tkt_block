from datetime import date, timedelta

import pytest
from httpx import AsyncClient

from app.models import Allocation, FlightBlock
from app.models.enums import AllocationStatus, BlockStatus
from app.services.expiry_service import run_expiry_sweep


@pytest.mark.asyncio
async def test_dashboard_airline_filter(
    client: AsyncClient, admin_headers: dict, sample_block: dict, sample_airline: dict
):
    other_payload = {
        "airline_name": "Other Air",
    }
    other_airline = await client.post(
        "/api/airlines/add", json=other_payload, headers=admin_headers
    )
    assert other_airline.status_code == 201

    other_block_payload = {
        "airline": "Other Air",
        "route": "Delhi-Bangalore",
        "departure_city": "Delhi",
        "arrival_city": "Bangalore",
        "outbound_date": "2026-12-15",
        "outbound_routing": "DIRECT",
        "outbound_departure_time": "09:00:00",
        "outbound_arrival_time": "11:00:00",
        "outbound_flight_no": "OA200",
        "minimum_selling_price": 4000,
        "total_seats": 30,
    }
    await client.post("/api/blocks/add", json=other_block_payload, headers=admin_headers)

    response = await client.get(
        f"/api/dashboard/blocks?airline={sample_airline['airline_name']}",
        headers=admin_headers,
    )
    assert response.status_code == 200
    blocks = response.json()
    assert len(blocks) == 1
    assert blocks[0]["airline"] == sample_airline["airline_name"]


@pytest.mark.asyncio
async def test_dashboard_defaults_to_active_blocks(
    client: AsyncClient, admin_headers: dict, sample_block: dict
):
    block_id = sample_block["block_id"]
    await client.delete(f"/api/blocks/{block_id}", headers=admin_headers)

    await client.post(
        "/api/airlines/add",
        json={"airline_name": "Active Air"},
        headers=admin_headers,
    )
    active_payload = {
        "airline": "Active Air",
        "route": "Delhi-Bangalore",
        "departure_city": "Delhi",
        "arrival_city": "Bangalore",
        "outbound_date": "2026-12-15",
        "outbound_routing": "DIRECT",
        "outbound_departure_time": "09:00:00",
        "outbound_arrival_time": "11:00:00",
        "outbound_flight_no": "AA200",
        "minimum_selling_price": 4000,
        "total_seats": 30,
    }
    await client.post("/api/blocks/add", json=active_payload, headers=admin_headers)

    response = await client.get("/api/dashboard/blocks", headers=admin_headers)
    assert response.status_code == 200
    blocks = response.json()
    assert len(blocks) == 1
    assert blocks[0]["status"] == "ACTIVE"


@pytest.mark.asyncio
async def test_dashboard_status_filter_all(
    client: AsyncClient, admin_headers: dict, sample_block: dict
):
    block_id = sample_block["block_id"]
    await client.delete(f"/api/blocks/{block_id}", headers=admin_headers)

    response = await client.get("/api/dashboard/blocks?status=ALL", headers=admin_headers)
    assert response.status_code == 200
    assert len(response.json()) == 1


@pytest.mark.asyncio
async def test_expiry_sweep_marks_past_blocks_and_allocations():
    past_date = date.today() - timedelta(days=5)
    block = FlightBlock(
        block_id="BLK-TEST-1",
        airline="Expired Air",
        route="Mumbai-Delhi",
        departure_city="Mumbai",
        arrival_city="Delhi",
        outbound_date=past_date,
        outbound_flight_no="EX100",
        total_seats=20,
        status=BlockStatus.ACTIVE,
    )
    await block.insert()

    allocation = Allocation(
        allocation_id="ALO-TEST-1",
        block_id=block.block_id,
        agent_id="AG-TEST-1",
        seats_allocated=5,
        hold_from_date=past_date - timedelta(days=10),
        hold_until_date=past_date - timedelta(days=1),
        status=AllocationStatus.ACTIVE,
    )
    await allocation.insert()

    result = await run_expiry_sweep()
    assert result["blocks_expired"] >= 1
    assert result["allocations_expired"] >= 1

    updated_block = await FlightBlock.find_one(FlightBlock.block_id == block.block_id)
    updated_alloc = await Allocation.find_one(Allocation.allocation_id == allocation.allocation_id)
    assert updated_block.status == BlockStatus.EXPIRED
    assert updated_alloc.status == AllocationStatus.EXPIRED
