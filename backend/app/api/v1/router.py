from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import auth, cases, dashboard, evidence, integrity_reports, intelligence

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(cases.router)
api_router.include_router(evidence.router)
api_router.include_router(intelligence.router)
api_router.include_router(integrity_reports.router)
