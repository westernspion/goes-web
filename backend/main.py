"""GOES Web Management Interface - FastAPI Backend."""

import shutil
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from config import HOST, PORT, BASE_DIR, DATA_DIRS, FRONTEND_DIST_DIR, STATSD_PORT
from database import init_db, close_db
from middleware import AccessLogMiddleware
from routers import files, logs, services, access_logs
from goesrecv_stats import start_stats_collector


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle."""
    await init_db()
    start_stats_collector(port=STATSD_PORT)
    yield
    await close_db()


app = FastAPI(
    title="GOES Web Management Interface",
    description="Web interface for managing GOES satellite receiver",
    version="1.0.0",
    lifespan=lifespan,
)

# Middleware (order matters — outermost first)
app.add_middleware(AccessLogMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(files.router)
app.include_router(logs.router)
app.include_router(services.router)
app.include_router(access_logs.router)


# Storage stats endpoint
@app.get("/api/storage")
async def get_storage_stats():
    """Get storage statistics."""
    stats = {}

    # Get disk usage for the base directory
    try:
        usage = shutil.disk_usage(BASE_DIR)
        stats["disk"] = {
            "total": usage.total,
            "used": usage.used,
            "free": usage.free,
            "percent": round(usage.used / usage.total * 100, 1),
        }
    except Exception as e:
        stats["disk"] = {"error": str(e)}

    # Get directory sizes
    def get_dir_size(path: Path) -> int:
        total = 0
        try:
            for item in path.rglob("*"):
                if item.is_file():
                    total += item.stat().st_size
        except (PermissionError, OSError):
            pass
        return total

    stats["directories"] = {}
    for name, path in DATA_DIRS.items():
        if path.exists():
            size = get_dir_size(path)
            stats["directories"][name] = {
                "size": size,
                "size_human": f"{size / 1024 / 1024:.1f} MB" if size < 1024**3 else f"{size / 1024**3:.2f} GB",
            }

    return stats


# Health check
@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok"}


# Serve static files (frontend build)
if FRONTEND_DIST_DIR.exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST_DIR / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve frontend for all non-API routes."""
        if full_path.startswith("api/"):
            return {"error": "Not found"}

        file_path = FRONTEND_DIST_DIR / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(FRONTEND_DIST_DIR / "index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=HOST, port=PORT)
