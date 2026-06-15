import time
from collections import defaultdict

from fastapi import HTTPException, Request, status

_WINDOW_SECONDS = 60
_MAX_ATTEMPTS = 5

_attempts: dict[str, list[float]] = defaultdict(list)


def _client_key(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def check_rate_limit(request: Request) -> None:
    key = _client_key(request)
    now = time.time()
    window_start = now - _WINDOW_SECONDS
    _attempts[key] = [t for t in _attempts[key] if t > window_start]
    if len(_attempts[key]) >= _MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again in a minute.",
        )


def record_failed_attempt(request: Request) -> None:
    key = _client_key(request)
    _attempts[key].append(time.time())
