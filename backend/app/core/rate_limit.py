import time
from collections import defaultdict, deque
from typing import Deque, Dict, Tuple

from fastapi import Request, status

from app.core.errors import error_response


class InMemoryRateLimiter:
    """Lightweight sliding-window rate limiter per (client_ip, bucket).

    NOTE: Suitable for single-instance deployments and protection tests.
    For horizontally scaled production deployments, replace with a Redis-backed limiter.
    """

    def __init__(self) -> None:
        self._hits: Dict[Tuple[str, str], Deque[float]] = defaultdict(deque)

    def check(self, key: Tuple[str, str], limit: int, window_seconds: int) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        bucket = self._hits[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            return False
        bucket.append(now)
        return True

    def reset(self) -> None:
        self._hits.clear()


rate_limiter = InMemoryRateLimiter()

# Route prefix -> (max_requests, window_seconds)
RATE_LIMIT_RULES = (
    ("/api/v1/auth/login", 20, 60),
    ("/api/v1/auth/register", 10, 60),
    ("/api/v1/issues", 60, 60),
)


def check_request_rate_limit(request: Request):
    path = request.url.path
    method = request.method.upper()
    if method not in {"POST", "PATCH", "PUT", "DELETE"}:
        return None
    client_ip = request.client.host if request.client else "unknown"
    for prefix, limit, window in RATE_LIMIT_RULES:
        if path.startswith(prefix):
            if not rate_limiter.check((client_ip, prefix), limit, window):
                return error_response(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    code="RATE_LIMIT_EXCEEDED",
                    message="Too many requests. Please wait before trying again.",
                )
    return None
