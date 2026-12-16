"""
Redis Pub/Sub broker for broadcasting WebSocket messages
across multiple FastAPI worker processes.
"""
import json
import asyncio
import logging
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


def get_chat_channel(conversation_id: str) -> str:
    return f"chat:{conversation_id}"
