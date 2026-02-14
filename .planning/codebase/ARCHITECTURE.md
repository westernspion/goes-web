# Architecture

**Analysis Date:** 2026-02-14

## Pattern Overview

**Overall:** Client-Server Architecture with API Gateway Pattern

**Key Characteristics:**
- Python FastAPI backend serving REST API endpoints
- React SPA frontend with client-side routing
- Backend serves frontend static files (SPA deployment pattern)
- Async I/O throughout backend with asyncio/aiosqlite
- Real-time metrics via UDP StatsD protocol (goesrecv → backend)

## Layers

**Frontend Application Layer:**
- Purpose: User interface and client-side application logic
- Location: `frontend/src/`
- Contains: React components, pages, routing, state management, API client calls
- Depends on: Backend REST API (`/api/*` endpoints), TanStack Query for data fetching
- Used by: End users via web browser

**Frontend Presentation Components:**
- Purpose: Reusable UI components (shadcn/ui based)
- Location: `frontend/src/components/ui/`
- Contains: Low-level presentational components (buttons, cards, dialogs, etc.)
- Depends on: Radix UI primitives, Tailwind CSS
- Used by: Frontend Application Layer components and pages

**Frontend Feature Components:**
- Purpose: Domain-specific UI components with business logic
- Location: `frontend/src/components/[Feature]/`
- Contains: `EarthTimelapse`, `FileBrowser`, `GoesrecvStats`, `LogViewer`, `ServiceControl`, `Layout`
- Depends on: UI components, API hooks via TanStack Query
- Used by: Page components in `frontend/src/pages/`

**Backend API Gateway:**
- Purpose: HTTP request handling, routing, middleware orchestration
- Location: `backend/main.py`
- Contains: FastAPI application initialization, middleware registration, router inclusion, SPA serving
- Depends on: Routers, middleware, database, config, stats collector
- Used by: Frontend via HTTP requests

**Backend Router Layer:**
- Purpose: API endpoint definitions grouped by resource
- Location: `backend/routers/`
- Contains: 
  - `files.py`: File browsing, download, preview, thumbnails
  - `logs.py`: Log file reading and tailing
  - `services.py`: Systemd service control and goesrecv stats
  - `access_logs.py`: Access log retrieval
- Depends on: Config, database, external system utilities (systemctl)
- Used by: Backend API Gateway (included as routers)

**Backend Service Layer:**
- Purpose: Cross-cutting concerns and background services
- Location: `backend/middleware.py`, `backend/goesrecv_stats.py`
- Contains:
  - `AccessLogMiddleware`: HTTP request/response logging to database
  - StatsD listener: UDP socket server for goesrecv metrics collection
- Depends on: Database for access logs, threading for background tasks
- Used by: Main application (middleware), stats endpoints

**Data Access Layer:**
- Purpose: Database connection management and queries
- Location: `backend/database.py`
- Contains: Singleton aiosqlite connection, schema initialization, WAL mode config
- Depends on: Config for DB path
- Used by: Middleware, routers needing database access

**Configuration Layer:**
- Purpose: Centralized environment-based configuration
- Location: `backend/config.py`
- Contains: Path resolution, environment variable parsing, service/log mappings
- Depends on: Environment variables (Docker-aware)
- Used by: All backend modules

## Data Flow

**Page Load:**

1. Browser requests route (e.g., `/dashboard`)
2. Backend catches non-API path in `serve_frontend()` catch-all
3. Backend serves `frontend/dist/index.html`
4. Browser loads React app, React Router activates
5. Page component mounts, TanStack Query triggers API calls
6. Backend API endpoints return JSON data
7. React components render with data

**State Management:**

- Server state: TanStack Query manages all API data (caching, refetching, loading states)
- Client state: React `useState` for local UI state (modals, filters, selections)
- URL state: React Router `useLocation`/`useNavigate` for navigation state
- No global state management library (Redux, Zustand, etc.)

**Service Control Flow:**

1. User clicks service action button (start/stop/restart)
2. Frontend sends POST to `/api/services/{name}/{action}`
3. Backend checks `HOST_AGENT_SOCKET` environment variable
4. If Docker: Send JSON request to Unix socket (host agent controls systemd)
5. If bare-metal: Execute `sudo systemctl {action} {service}.service` directly
6. Return success/error response
7. Frontend invalidates service status query, triggers refetch

**Stats Collection Flow:**

1. goesrecv sends UDP packets to port 8125 (StatsD format)
2. Background thread in `goesrecv_stats.py` receives UDP datagrams
3. Parse statsd lines, extract metric name and value
4. Update `_latest_stats` dict, append to `_stats_history` deque
5. Frontend polls `/api/services/goesrecv/stats` every 5 seconds
6. Return current stats and connection status

**File Browsing Flow:**

1. Frontend requests `/api/files/browse?path={relative_path}`
2. Backend resolves path relative to `BASE_DIR`
3. Security check: `is_path_safe()` verifies path is within allowed `DATA_DIRS`
4. List directory contents with `Path.iterdir()`
5. Return file metadata (name, size, modified time, type)
6. For thumbnails: Check cache by MD5 hash of path+mtime+size
7. If not cached: PIL generates thumbnail, saves to cache, returns JPEG

## Key Abstractions

**API Router:**
- Purpose: Group related endpoints with common prefix
- Examples: `backend/routers/files.py`, `backend/routers/services.py`
- Pattern: FastAPI `APIRouter` with prefix and tags

**Pydantic Models:**
- Purpose: Request/response validation and serialization
- Examples: `FileInfo`, `DirectoryListing`, `ServiceStatus`, `ServiceAction`
- Pattern: `BaseModel` subclasses with type annotations

**React Query Hooks:**
- Purpose: Declarative data fetching with caching
- Examples: `useQuery` in all page/component files
- Pattern: `useQuery({ queryKey, queryFn, refetchInterval })`

**Singleton Database Connection:**
- Purpose: Single persistent connection with WAL mode
- Examples: `_db` module-level variable in `database.py`
- Pattern: `get_db()` returns initialized connection, `init_db()` on startup, `close_db()` on shutdown

**Path Alias (`@/`):**
- Purpose: Clean imports without relative path hell
- Examples: `import { cn } from '@/lib/utils'`
- Pattern: TypeScript path mapping in `tsconfig.json`

## Entry Points

**Backend Entry:**
- Location: `backend/main.py`
- Triggers: `uvicorn backend.main:app` or Docker CMD
- Responsibilities: 
  - Initialize database and stats collector via `lifespan` context manager
  - Register middleware (CORS, access logging)
  - Include routers for API endpoints
  - Serve frontend static files for non-API routes

**Frontend Entry:**
- Location: `frontend/src/main.tsx`
- Triggers: Browser loads `/` (index.html)
- Responsibilities:
  - Initialize React Query client with default options
  - Setup routing with BrowserRouter
  - Wrap app in providers (QueryClient, Tooltip, Toast)
  - Render `<App />` component

**Application Component:**
- Location: `frontend/src/App.tsx`
- Triggers: Rendered by `main.tsx`
- Responsibilities:
  - Define route configuration with React Router
  - Wrap all routes in `<Layout>` for consistent navigation

**Docker Compose Entry:**
- Location: `docker-compose.yml`
- Triggers: `docker compose up`
- Responsibilities:
  - Build container from `Dockerfile`
  - Mount read-only data volumes
  - Expose port 8080 for HTTP, 8125 for StatsD
  - Set environment variables for container paths

## Error Handling

**Strategy:** Layered error handling with user-friendly messages

**Backend Patterns:**
- HTTP exceptions: `raise HTTPException(status_code, detail)` for client errors
- Path validation: Return 403 Forbidden for unsafe paths, 404 for not found
- Service errors: Catch subprocess/socket exceptions, return structured error response
- Database errors: Log exceptions, never let DB errors break requests (best-effort logging)
- File operations: Try/except with PermissionError, OSError handling

**Frontend Patterns:**
- Query errors: TanStack Query error states displayed in UI
- Toast notifications: `toast.error()` from sonner for user actions
- Conditional rendering: Check `isLoading`, `error` states before rendering data
- Graceful degradation: Show "Unable to load" messages, not blank screens

## Cross-Cutting Concerns

**Logging:** 
- Backend: Python `logging` module (INFO level for initialization, WARNING for errors)
- Frontend: Console errors in development, toast notifications for user feedback

**Validation:** 
- Backend: Pydantic models validate request/response schemas automatically
- Path security: `is_path_safe()` function validates all file paths before access
- Service names: Check against `ALLOWED_SERVICES` whitelist

**Authentication:** 
- None - designed for local network use behind Cloudflare Tunnel
- Cloudflare Access handles authentication at tunnel level (external to app)

**Caching:**
- Thumbnail cache: Disk-based with MD5 hashing in `THUMBNAIL_CACHE_DIR`
- TanStack Query: Automatic client-side caching with configurable stale times
- HTTP headers: `Cache-Control: public, max-age=86400` for thumbnails

**Configuration:**
- Backend: Environment variables parsed in `config.py`, defaults for bare-metal dev
- Frontend: Vite build-time config in `vite.config.ts`
- Docker: Environment variables in `docker-compose.yml` override defaults

---

*Architecture analysis: 2026-02-14*
