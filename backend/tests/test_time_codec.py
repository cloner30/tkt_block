from datetime import time

import pytest

from app.services.time_codec import normalize_block_times, str_to_time, time_to_str


def test_time_to_str_and_back():
    value = time(8, 30)
    assert time_to_str(value) == "08:30:00"
    assert str_to_time("08:30:00") == value
    assert str_to_time("08:30") == value


def test_normalize_block_times():
    payload = {
        "outbound_departure_time": time(9, 0),
        "airline": "Test",
    }
    normalized = normalize_block_times(payload)
    assert normalized["outbound_departure_time"] == "09:00:00"
    assert normalized["airline"] == "Test"
