"""
Redis Pub/Sub broker for broadcasting WebSocket messages
across multiple FastAPI worker processes.
"""
import asyncio
import json
import logging
from typing import Awaitable, Callable

from app.core.config import settings
from app.infrastructure.cache.redis_client import get_redis

logger = logging.getLogger(__name__)


def publish_message(channel: str, payload: dict) -> bool:
    """Publish a message to a Redis channel. Returns True on success."""
    r = get_redis()
    if not r:
        return False
    try:
        r.publish(channel, json.dumps(payload))
        return True
    except Exception as e:
        logger.warning("Redis publish failed: %s", e)
        return False


async def subscribe_channel(
    channel: str,
    on_message: Callable[[dict], Awaitable[None]],
) -> None:
    """
    Subscribe to a Redis Pub/Sub channel and invoke on_message for each event.
    Exits quietly if Redis is unavailable or task is cancelled.
    """
    if not get_redis():
        return

    import redis.asyncio as aioredis

    client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    pubsub = client.pubsub()
    try:
        await pubsub.subscribe(channel)
        async for msg in pubsub.listen():
            if msg.get("type") != "message":
                continue
            try:
                data = json.loads(msg["data"])
                await on_message(data)
            except Exception as e:
                logger.warning("Failed to dispatch pubsub message: %s", e)
    except asyncio.CancelledError:
        raise
    except Exception as e:
        logger.warning("Redis subscribe loop ended for %s: %s", channel, e)
    finally:
        try:
            await pubsub.unsubscribe(channel)
            await pubsub.close()
            await client.aclose()
        except Exception:
            pass


def get_chat_channel(conversation_id: str) -> str:
    return f"chat:{conversation_id}"
