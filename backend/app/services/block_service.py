from datetime import date, time
from typing import Any, Optional

from app.constants import VALID_CITIES
from app.models.enums import RoutingType


def _validate_city(city: str, field_name: str) -> None:
    if city not in VALID_CITIES:
        raise ValueError(f"INVALID_{field_name}:{city}")


def _validate_direct_times(
    departure_time: Optional[time],
    arrival_time: Optional[time],
    prefix: str,
) -> None:
    if departure_time and arrival_time and departure_time >= arrival_time:
        raise ValueError(f"INVALID_{prefix}_DIRECT_TIMES")


def _validate_one_stop_times(
    departure_time: Optional[time],
    connection_arrival_time: Optional[time],
    connection_departure_time: Optional[time],
    final_arrival_time: Optional[time],
    prefix: str,
) -> None:
    if (
        departure_time
        and connection_arrival_time
        and departure_time >= connection_arrival_time
    ):
        raise ValueError(f"INVALID_{prefix}_LEG1_TIMES")
    if (
        connection_departure_time
        and final_arrival_time
        and connection_departure_time >= final_arrival_time
    ):
        raise ValueError(f"INVALID_{prefix}_LEG2_TIMES")


def _validate_one_stop(
    routing: RoutingType,
    departure_city: str,
    arrival_city: str,
    connection_city: Optional[str],
    connection_arrival_time: Optional[time],
    connection_departure_time: Optional[time],
    flight_no_2: Optional[str],
    prefix: str,
) -> None:
    if routing != RoutingType.ONE_STOP:
        return
    if not connection_city:
        raise ValueError(f"MISSING_{prefix}_CONNECTION_CITY")
    if connection_city not in VALID_CITIES:
        raise ValueError(f"INVALID_{prefix}_CONNECTION_CITY:{connection_city}")
    if connection_city in (departure_city, arrival_city):
        raise ValueError(f"INVALID_{prefix}_CONNECTION_CITY_SAME")
    if not connection_arrival_time:
        raise ValueError(f"MISSING_{prefix}_CONNECTION_ARRIVAL_TIME")
    if not connection_departure_time:
        raise ValueError(f"MISSING_{prefix}_CONNECTION_DEPARTURE_TIME")
    if connection_departure_time < connection_arrival_time:
        raise ValueError(f"INVALID_{prefix}_CONNECTION_TIMES")
    if not flight_no_2:
        raise ValueError(f"MISSING_{prefix}_FLIGHT_NO_2")


def _validate_outbound_times(
    routing: RoutingType,
    outbound_departure_time: Optional[time],
    outbound_arrival_time: Optional[time],
    connection_arrival_time: Optional[time],
    connection_departure_time: Optional[time],
) -> None:
    if routing == RoutingType.DIRECT:
        _validate_direct_times(outbound_departure_time, outbound_arrival_time, "OUTBOUND")
        return
    _validate_one_stop_times(
        outbound_departure_time,
        connection_arrival_time,
        connection_departure_time,
        outbound_arrival_time,
        "OUTBOUND",
    )


def _validate_return_times(
    return_routing: RoutingType,
    return_departure_time: Optional[time],
    return_arrival_time: Optional[time],
    return_connection_arrival_time: Optional[time],
    return_connection_departure_time: Optional[time],
) -> None:
    if return_routing == RoutingType.DIRECT:
        _validate_direct_times(return_departure_time, return_arrival_time, "RETURN")
        return
    _validate_one_stop_times(
        return_departure_time,
        return_connection_arrival_time,
        return_connection_departure_time,
        return_arrival_time,
        "RETURN",
    )


def validate_block_fields(
    *,
    departure_city: str,
    arrival_city: str,
    outbound_routing: RoutingType,
    outbound_departure_time: Optional[time],
    outbound_arrival_time: Optional[time],
    connection_city: Optional[str] = None,
    connection_arrival_time: Optional[time] = None,
    connection_departure_time: Optional[time] = None,
    outbound_flight_no_2: Optional[str] = None,
    return_date: Optional[date] = None,
    return_routing: Optional[RoutingType] = None,
    return_departure_time: Optional[time] = None,
    return_arrival_time: Optional[time] = None,
    return_connection_city: Optional[str] = None,
    return_connection_arrival_time: Optional[time] = None,
    return_connection_departure_time: Optional[time] = None,
    return_flight_no: Optional[str] = None,
    return_flight_no_2: Optional[str] = None,
    return_route: Optional[str] = None,
    minimum_selling_price: Optional[float] = None,
    require_price: bool = False,
    require_outbound_times: bool = False,
    require_return_route: bool = False,
) -> None:
    _validate_city(departure_city, "DEPARTURE_CITY")
    _validate_city(arrival_city, "ARRIVAL_CITY")
    if departure_city == arrival_city:
        raise ValueError("SAME_CITIES")

    if require_outbound_times:
        if not outbound_departure_time:
            raise ValueError("MISSING_OUTBOUND_DEPARTURE_TIME")
        if not outbound_arrival_time:
            raise ValueError("MISSING_OUTBOUND_ARRIVAL_TIME")

    _validate_one_stop(
        outbound_routing,
        departure_city,
        arrival_city,
        connection_city,
        connection_arrival_time,
        connection_departure_time,
        outbound_flight_no_2,
        "OUTBOUND",
    )

    if outbound_departure_time and outbound_arrival_time:
        _validate_outbound_times(
            outbound_routing,
            outbound_departure_time,
            outbound_arrival_time,
            connection_arrival_time,
            connection_departure_time,
        )

    if return_date:
        if not return_routing:
            raise ValueError("MISSING_RETURN_ROUTING")
        if not return_departure_time:
            raise ValueError("MISSING_RETURN_DEPARTURE_TIME")
        if not return_arrival_time:
            raise ValueError("MISSING_RETURN_ARRIVAL_TIME")
        if not return_flight_no:
            raise ValueError("MISSING_RETURN_FLIGHT_NO")
        if require_return_route and not return_route:
            raise ValueError("MISSING_RETURN_ROUTE")
        _validate_one_stop(
            return_routing,
            arrival_city,
            departure_city,
            return_connection_city,
            return_connection_arrival_time,
            return_connection_departure_time,
            return_flight_no_2,
            "RETURN",
        )
        if return_departure_time and return_arrival_time:
            _validate_return_times(
                return_routing,
                return_departure_time,
                return_arrival_time,
                return_connection_arrival_time,
                return_connection_departure_time,
            )

    if require_price:
        if minimum_selling_price is None or minimum_selling_price <= 0:
            raise ValueError("INVALID_MINIMUM_SELLING_PRICE")


from app.services.time_codec import str_to_time


def block_to_dict(block: Any) -> dict:
    return {
        "block_id": block.block_id,
        "airline": block.airline,
        "route": block.route,
        "departure_city": block.departure_city,
        "arrival_city": block.arrival_city,
        "outbound_date": block.outbound_date,
        "return_date": block.return_date,
        "return_route": block.return_route,
        "outbound_flight_no": block.outbound_flight_no,
        "return_flight_no": block.return_flight_no,
        "outbound_routing": block.outbound_routing,
        "outbound_departure_time": str_to_time(block.outbound_departure_time),
        "outbound_arrival_time": str_to_time(block.outbound_arrival_time),
        "connection_city": block.connection_city,
        "connection_arrival_time": str_to_time(block.connection_arrival_time),
        "connection_departure_time": str_to_time(block.connection_departure_time),
        "outbound_flight_no_2": block.outbound_flight_no_2,
        "return_routing": block.return_routing,
        "return_departure_time": str_to_time(block.return_departure_time),
        "return_arrival_time": str_to_time(block.return_arrival_time),
        "return_connection_city": block.return_connection_city,
        "return_connection_arrival_time": str_to_time(block.return_connection_arrival_time),
        "return_connection_departure_time": str_to_time(block.return_connection_departure_time),
        "return_flight_no_2": block.return_flight_no_2,
        "minimum_selling_price": block.minimum_selling_price,
        "total_seats": block.total_seats,
        "created_date": block.created_date,
        "status": block.status,
    }
