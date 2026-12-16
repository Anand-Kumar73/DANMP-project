import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.v1.router import api_router

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: launch background worker. Shutdown: cancel it."""
    from app.workers.fcm_worker import run_worker
    worker_task = asyncio.create_task(run_worker())
    logger.info("DANMP API started")
    yield
    worker_task.cancel()
    try:
        await worker_task
    except asyncio.CancelledError:
        pass
    logger.info("DANMP API shutdown")


app = FastAPI(
    title=settings.APP_NAME,
    description="Digital Alumni Networking and Mentorship Platform",
    version=settings.APP_VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# All v1 routes
app.include_router(api_router, prefix="/api/v1")


@app.get("/")
def root():
    return {"message": "DANMP API", "status": "running", "version": settings.APP_VERSION}


@app.get("/api/health")
def health_check():
    from app.infrastructure.cache.redis_client import redis_available
    return {
        "status": "healthy",
        "project": "DANMP",
        "redis": redis_available(),
    }
