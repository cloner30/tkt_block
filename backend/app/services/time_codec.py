from datetime import time
from typing import Any, Optional

TIME_FIELDS = (
    "outbound_departure_time",
    "outbound_arrival_time",
    "connection_arrival_time",
    "connection_departure_time",
    "return_departure_time",
    "return_arrival_time",
    "return_connection_arrival_time",
    "return_connection_departure_time",
)


def time_to_str(value: Any) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, time):
        return value.isoformat()
    return str(value)


def str_to_time(value: Any) -> Optional[time]:
    if value is None:
        return None
    if isinstance(value, time):
        return value
    text = str(value)
    if len(text) == 5:
        text = f"{text}:00"
    hour, minute, second = text.split(":")
    return time(int(hour), int(minute), int(second))


def normalize_block_times(data: dict) -> dict:
    result = dict(data)
    for field in TIME_FIELDS:
        if field in result:
            result[field] = time_to_str(result.get(field))
    return result
