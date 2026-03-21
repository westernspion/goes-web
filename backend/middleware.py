"""Access-log middleware — logs HTTP requests to SQLite."""

import time
import logging

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from database import get_db

logger = logging.getLogger(__name__)

# Paths to skip logging (static assets and the access-logs endpoint itself)
_SKIP_PREFIXES = ("/assets/", "/api/access-logs")


class AccessLogMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        path = request.url.path

        # Skip noisy / recursive paths
        if any(path.startswith(p) for p in _SKIP_PREFIXES):
            return await call_next(request)

        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = (time.perf_counter() - start) * 1000

        # Best-effort log — never let logging break a request
        try:
            client_ip = (
                request.headers.get("cf-connecting-ip")
                or request.headers.get("x-real-ip")
                or request.headers.get("x-forwarded-for", "").split(",")[0].strip()
                or (request.client.host if request.client else None)
            )
            db = await get_db()
            await db.execute(
                """INSERT INTO access_logs
                   (method, path, status_code, duration_ms, client_ip, user_agent, referer)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (
                    request.method,
                    path,
                    response.status_code,
                    round(duration_ms, 2),
                    client_ip,
                    request.headers.get("user-agent"),
                    request.headers.get("referer"),
                ),
            )
            await db.commit()
        except Exception:
            logger.exception("Failed to log access")

        return response
