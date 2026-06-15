import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.models import User
from app.routers import agent_requests, agents, airlines, allocations, audit, auth, blocks, dashboard, users
from app.services.expiry_service import run_expiry_sweep

EXPIRY_INTERVAL_SECONDS = 3600


async def _expiry_loop() -> None:
    while True:
        await asyncio.sleep(EXPIRY_INTERVAL_SECONDS)
        try:
            await run_expiry_sweep()
        except Exception:
            pass


def create_app(*, enable_expiry_loop: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        settings.validate_security()
        await init_db()
        await run_expiry_sweep()
        expiry_task = None
        if enable_expiry_loop:
            expiry_task = asyncio.create_task(_expiry_loop())
        yield
        if expiry_task is not None:
            expiry_task.cancel()
            try:
                await expiry_task
            except asyncio.CancelledError:
                pass

    app = FastAPI(
        title="Ticket Block Management System",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth.router)
    app.include_router(users.router)
    app.include_router(audit.router)
    app.include_router(blocks.router)
    app.include_router(agents.router)
    app.include_router(airlines.router)
    app.include_router(allocations.router)
    app.include_router(agent_requests.router)
    app.include_router(dashboard.router)

    @app.get("/health")
    async def health():
        try:
            await User.get_motor_collection().database.command("ping")
        except Exception as exc:
            raise HTTPException(status_code=503, detail="Database unavailable") from exc
        return {"status": "ok", "database": "connected"}

    return app
