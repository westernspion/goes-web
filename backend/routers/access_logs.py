"""Access-log query and stats endpoints."""

from fastapi import APIRouter, Query
from database import get_db

router = APIRouter(prefix="/api/access-logs", tags=["access-logs"])


@router.get("/")
async def get_access_logs(
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    path: str | None = Query(None, description="Filter by path prefix"),
    method: str | None = Query(None, description="Filter by HTTP method"),
):
    """Return recent access log entries."""
    db = await get_db()
    clauses = []
    params: list = []

    if path:
        clauses.append("path LIKE ?")
        params.append(f"{path}%")
    if method:
        clauses.append("method = ?")
        params.append(method.upper())

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = f"""
        SELECT id, timestamp, method, path, status_code,
               duration_ms, client_ip, user_agent, referer
        FROM access_logs {where}
        ORDER BY id DESC
        LIMIT ? OFFSET ?
    """
    params.extend([limit, offset])

    rows = await db.execute_fetchall(sql, params)
    cols = [
        "id", "timestamp", "method", "path", "status_code",
        "duration_ms", "client_ip", "user_agent", "referer",
    ]
    return [dict(zip(cols, row)) for row in rows]


@router.get("/stats")
async def get_access_log_stats():
    """Return aggregate access-log statistics."""
    db = await get_db()

    # Total requests
    total = (await db.execute_fetchall("SELECT COUNT(*) FROM access_logs"))[0][0]

    # Requests in last 24 h
    last_24h = (await db.execute_fetchall(
        "SELECT COUNT(*) FROM access_logs "
        "WHERE timestamp >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')"
    ))[0][0]

    # Top paths
    top_paths = await db.execute_fetchall(
        "SELECT path, COUNT(*) as cnt FROM access_logs "
        "GROUP BY path ORDER BY cnt DESC LIMIT 10"
    )

    # Status code breakdown
    status_codes = await db.execute_fetchall(
        "SELECT status_code, COUNT(*) as cnt FROM access_logs "
        "GROUP BY status_code ORDER BY cnt DESC"
    )

    # Average response time
    avg_duration = (await db.execute_fetchall(
        "SELECT AVG(duration_ms) FROM access_logs"
    ))[0][0]

    # Requests per hour (last 24 h)
    hourly = await db.execute_fetchall(
        "SELECT strftime('%Y-%m-%dT%H:00:00Z', timestamp) as hour, COUNT(*) as cnt "
        "FROM access_logs "
        "WHERE timestamp >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day') "
        "GROUP BY hour ORDER BY hour"
    )

    return {
        "total_requests": total,
        "last_24h_requests": last_24h,
        "avg_duration_ms": round(avg_duration, 2) if avg_duration else 0,
        "top_paths": [{"path": p, "count": c} for p, c in top_paths],
        "status_codes": [{"code": s, "count": c} for s, c in status_codes],
        "hourly": [{"hour": h, "count": c} for h, c in hourly],
    }
