from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    dashboard,
    catalog,
    bookings,
    wallet,
    profiles,
    chat,
    notifications,
    media,
    reports,
)

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(catalog.router)
api_router.include_router(bookings.router)
api_router.include_router(wallet.router)
api_router.include_router(profiles.router)
api_router.include_router(chat.router)
api_router.include_router(notifications.router)
api_router.include_router(media.router)
api_router.include_router(reports.router)
