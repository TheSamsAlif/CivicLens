from fastapi import APIRouter

from app.api.v1 import admin, ai, auth, categories, geo, health, intelligence, issues

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(categories.router)
api_router.include_router(geo.router)
api_router.include_router(issues.router)
api_router.include_router(ai.router)
api_router.include_router(intelligence.router)
api_router.include_router(admin.router)
