# External Integrations

**Analysis Date:** 2026-02-14

## APIs & External Services

**None:** This application is self-contained with no external API dependencies. All data sources are local file systems and system services.

## Data Storage

**Databases:**
- SQLite (local file-based)
  - Connection: `aiosqlite` async driver
  - Path: `GOES_DB_DIR/goes-web.db` (configurable via env var)
  - Schema: `access_logs` table for HTTP request logging
  - WAL mode enabled for concurrent reads
  - Location: `backend/database.py`

**File Storage:**
- Local filesystem only
  - Satellite imagery directories (read-only mounts in Docker):
    - `{GOES_DATA_DIR}/goes19` - GOES-19 satellite images
    - `{GOES_DATA_DIR}/emwin` - EMWIN weather data
    - `{GOES_DATA_DIR}/nws` - National Weather Service products
    - `{GOES_DATA_DIR}/assets` - Asset files
  - Log files (read-only mounts in Docker):
    - `{GOES_DATA_DIR}/goesrecv.log`
    - `{GOES_DATA_DIR}/goesproc.log`
  - Thumbnail cache (writable):
    - `{GOES_THUMBNAIL_CACHE_DIR}` - Generated image thumbnails
    - Implementation: `backend/routers/files.py`
  - Database storage (writable):
    - `{GOES_DB_DIR}` - SQLite database location

**Caching:**
- In-memory thumbnail cache using Python dictionaries
- Filesystem thumbnail cache at `THUMBNAIL_CACHE_DIR`
- Implementation: `backend/routers/files.py`

## Authentication & Identity

**Auth Provider:**
- None - No authentication or authorization
  - Application designed for local network/localhost access only
  - CORS allows all origins (`allow_origins=["*"]`)
  - No user management or session handling

## Monitoring & Observability

**Error Tracking:**
- None

**Logs:**
- Python `logging` module to stdout/stderr
- Frontend: Browser console
- No structured logging or external log aggregation

**Metrics:**
- StatsD UDP receiver for goesrecv satellite receiver metrics
  - Port: 8125/udp (configurable via `GOES_STATSD_PORT`)
  - Protocol: StatsD over UDP
  - Implementation: `backend/goesrecv_stats.py`
  - Metrics stored in-memory (deque with 300-item limit, ~5 minutes at 1/sec)
  - Exposed via `/api/services/goesrecv/stats` and `/api/services/goesrecv/stats/history`

## CI/CD & Deployment

**Hosting:**
- Self-hosted (Raspberry Pi or similar Linux server)
- Docker container orchestration via Docker Compose
- Intended for local network access only

**CI Pipeline:**
- None - Manual deployment

**Build Process:**
- Multi-stage Dockerfile:
  1. Frontend build stage: Node 20 Alpine, `npm ci && npm run build`
  2. Runtime stage: Python 3.12 slim, pip install, copy backend + built frontend
- Start script (`start.sh`) for bare-metal deployment:
  1. Create Python venv if missing
  2. Install Python dependencies
  3. Build frontend if `frontend/dist` missing
  4. Run uvicorn server

## Environment Configuration

**Required env vars:**
- None (all have defaults)

**Optional env vars:**
- `GOES_DATA_DIR` - Base directory for satellite data (default: `/home/bradley/satellite_stuff`)
- `GOES_DB_DIR` - Database directory (default: same as `GOES_DATA_DIR`)
- `GOES_THUMBNAIL_CACHE_DIR` - Thumbnail cache location (default: `{GOES_DATA_DIR}/.thumbnail_cache`)
- `GOES_FRONTEND_DIST` - Frontend build output path (default: `backend/../frontend/dist`)
- `GOES_AGENT_SOCKET` - Unix socket path for host agent (optional, for Docker service control)
- `GOES_STATSD_PORT` - StatsD UDP listener port (default: `8125`)

**Secrets location:**
- Not applicable - No API keys or credentials required

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

## System Service Integration

**Systemd Service Control:**
- Controls: `goesrecv.service`, `goesproc.service`
- Methods:
  1. **Docker**: Unix socket to host agent at `GOES_AGENT_SOCKET` (JSON protocol)
  2. **Bare-metal**: Direct `sudo systemctl` commands via subprocess
- Operations: `start`, `stop`, `restart`, `is-active`, `show`
- Implementation: `backend/routers/services.py`
- Requires: Passwordless sudo for systemctl commands (bare-metal) or host agent socket (Docker)

**Log Streaming:**
- Sources:
  1. **File-based**: Tail log files via `aiofiles` and async file reading
  2. **Journalctl**: Stream from systemd journal via subprocess (when `USE_JOURNALCTL=True`)
- Protocol: Server-Sent Events (SSE) for real-time streaming
- Implementation: `backend/routers/logs.py`
- Frontend: Native `EventSource` API in `frontend/src/components/LogViewer/LogViewer.tsx`

## Internal API Communication

**Frontend → Backend:**
- Protocol: HTTP REST + Server-Sent Events
- Base path: `/api`
- Client: Native `fetch` API (no axios or other HTTP client library)
- State management: `@tanstack/react-query` for caching and refetching

**Key Endpoints:**
- `GET /api/health` - Health check
- `GET /api/storage` - Disk usage statistics
- `GET /api/files/browse?path={path}` - Directory listing
- `GET /api/files/preview/{path}` - Image preview/download
- `GET /api/files/thumbnail?path={path}&size={size}` - Generated thumbnail
- `GET /api/logs/{name}?lines={lines}` - Log content
- `GET /api/logs/{name}/stream` - Real-time log streaming (SSE)
- `GET /api/services/status` - All service statuses
- `GET /api/services/{name}/status` - Single service status
- `POST /api/services/{name}/start` - Start service
- `POST /api/services/{name}/stop` - Stop service
- `POST /api/services/{name}/restart` - Restart service
- `GET /api/services/goesrecv/stats` - Current goesrecv metrics
- `GET /api/services/goesrecv/stats/history` - Historical metrics
- `GET /api/access-logs?limit={limit}&offset={offset}` - Access log query

**Dev Proxy:**
- Vite dev server proxies `/api` requests to `http://localhost:8080`
- Configuration: `frontend/vite.config.ts`

---

*Integration audit: 2026-02-14*
