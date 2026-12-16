"""
Redis client — rate limiting, pub/sub, dashboard caching.
Falls back gracefully if Redis is not available (dev without Redis).
"""
import redis
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

_redis_client: redis.Redis | None = None


def get_redis() -> redis.Redis | None:
    """
    Returns a Redis client. Returns None if Redis is unavailable
    so the app keeps running without it in development.
    """
    global _redis_client
    if _redis_client is not None:
        return _redis_client
    try:
        client = redis.Redis.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=2,
            socket_timeout=2,
        )
        client.ping()
        _redis_client = client
        logger.info("Redis connected: %s", settings.REDIS_URL)
        return _redis_client
    except Exception as e:
        logger.warning("Redis unavailable (%s) — rate limiting disabled", e)
        return None


def redis_available() -> bool:
    return get_redis() is not None
