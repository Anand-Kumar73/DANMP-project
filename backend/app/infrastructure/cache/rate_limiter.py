"""
Redis-based rate limiter for login attempts.
Falls back to no-op if Redis unavailable.
"""
from app.infrastructure.cache.redis_client import get_redis

MAX_ATTEMPTS = 5
WINDOW_SECONDS = 300  # 5 minutes


def check_rate_limit(identifier: str) -> tuple[bool, int]:
    """
    Returns (is_blocked, attempts_so_far).
    identifier = IP or email string.
    """
    r = get_redis()
    if not r:
        return False, 0  # Redis down — allow request

    key = f"login_fail:{identifier}"
    attempts = r.get(key)
    count = int(attempts) if attempts else 0

    if count >= MAX_ATTEMPTS:
        return True, count
    return False, count


def record_failed_attempt(identifier: str) -> int:
    """Increment failure counter. Returns new count."""
    r = get_redis()
    if not r:
        return 0
    key = f"login_fail:{identifier}"
    pipe = r.pipeline()
    pipe.incr(key)
    pipe.expire(key, WINDOW_SECONDS)
    results = pipe.execute()
    return results[0]


def clear_rate_limit(identifier: str) -> None:
    """Clear on successful login."""
    r = get_redis()
    if not r:
        return
    r.delete(f"login_fail:{identifier}")


def get_ttl(identifier: str) -> int:
    """Returns seconds until rate limit resets."""
    r = get_redis()
    if not r:
        return 0
    return r.ttl(f"login_fail:{identifier}")
