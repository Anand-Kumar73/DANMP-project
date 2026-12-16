"""
Background worker — retries failed FCM pushes and cleans up revoked tokens.
In production: run as a separate process or use Celery/ARQ.
For now: FastAPI lifespan startup task (runs every 10 minutes).
"""
import asyncio
import logging
from datetime import datetime, timezone, timedelta

logger = logging.getLogger(__name__)


async def cleanup_revoked_tokens():
    """Remove device tokens marked inactive older than 30 days."""
    try:
        from app.infrastructure.database import SessionLocal
        from app.models.notification import DeviceToken

        db = SessionLocal()
        cutoff = datetime.now(timezone.utc) - timedelta(days=30)
        deleted = db.query(DeviceToken).filter(
            DeviceToken.is_active == False,
            DeviceToken.updated_at < cutoff,
        ).delete()
        db.commit()
        db.close()
        if deleted:
            logger.info("FCM worker: cleaned up %d revoked tokens", deleted)
    except Exception as e:
        logger.warning("FCM worker cleanup failed: %s", e)


async def run_worker():
    """Runs cleanup loop every 10 minutes."""
    logger.info("FCM worker started")
    while True:
        await cleanup_revoked_tokens()
        await asyncio.sleep(600)  # 10 minutes
