# Technology Stack

**Analysis Date:** 2026-02-14

## Languages

**Primary:**
- TypeScript - Frontend application code
- Python 3.10+ - Backend API server

**Secondary:**
- JavaScript (CommonJS) - Build configuration (`frontend/.eslintrc.cjs`)
- Bash - Startup scripts (`start.sh`)

## Runtime

**Environment:**
- Python 3.12 (Docker production), Python 3.10+ (development)
- Node.js 20 (Docker production), Node.js 20.20.0 (development)

**Package Manager:**
- npm - Frontend dependencies
- Lockfile: `frontend/package-lock.json` (lockfileVersion 3)
- pip - Backend dependencies
- Python venv - Virtual environment isolation

## Frameworks

**Core:**
- FastAPI 0.109.0 - Python web framework for backend API
- React 18.2.0 - Frontend UI library
- React Router DOM 6.21.3 - Client-side routing

**Testing:**
- Not detected

**Build/Dev:**
- Vite 5.0.12 - Frontend build tool and dev server
- TypeScript 5.3.3 - Type checking and compilation
- ESLint 8.56.0 - Code linting
- Uvicorn 0.27.0 - ASGI server for FastAPI

## Key Dependencies

**Critical:**
- `@tanstack/react-query` 5.17.19 - Data fetching and state management for API calls
- `fastapi` 0.109.0 - Backend web framework
- `uvicorn[standard]` 0.27.0 - ASGI server with websockets and HTTP/2 support
- `sse-starlette` 2.0.0 - Server-Sent Events for real-time log streaming
- `aiosqlite` 0.19.0 - Async SQLite database driver

**Infrastructure:**
- `react-router-dom` 6.21.3 - Frontend routing
- `Pillow` 10.2.0 - Python image processing for thumbnails
- `aiofiles` 23.2.1 - Async file I/O operations
- `tailwindcss` 4.1.18 - CSS utility framework
- `@radix-ui/*` 1.x - Headless UI component primitives (dialog, progress, select, slider, switch, tooltip, scroll-area, separator, toggle, slot)
- `lucide-react` 0.563.0 - Icon library
- `sonner` 2.0.7 - Toast notifications
- `gif.js` 0.2.0 - GIF generation (likely for timelapses)
- `class-variance-authority` 0.7.1 - Component variant styling
- `clsx` 2.1.1 - Conditional className utilities
- `tailwind-merge` 3.4.0 - Tailwind class merging

## Configuration

**Environment:**
- Environment variables control paths and behavior
- Docker: `GOES_DATA_DIR`, `GOES_DB_DIR`, `GOES_THUMBNAIL_CACHE_DIR`, `GOES_FRONTEND_DIST`, `GOES_AGENT_SOCKET`, `GOES_STATSD_PORT`
- Bare-metal: Defaults to `/home/bradley/satellite_stuff` paths
- No `.env` files detected in repository

**Build:**
- `frontend/vite.config.ts` - Vite configuration with React plugin, Tailwind, path aliases (`@/*` → `src/*`), dev proxy for `/api` → `http://localhost:8080`
- `frontend/tsconfig.json` - TypeScript configuration (ES2020 target, strict mode, React JSX)
- `frontend/.eslintrc.cjs` - ESLint configuration (TypeScript, React hooks, react-refresh plugins)
- `docker-compose.yml` - Container orchestration with volume mounts
- `Dockerfile` - Multi-stage build (Node 20 Alpine for frontend, Python 3.12 slim for runtime)
- `backend/requirements.txt` - Python dependency pinning

## Platform Requirements

**Development:**
- Python 3.10+ with venv module
- Node.js 18+ with npm
- Linux/Unix environment (uses systemctl, journalctl via subprocess)

**Production:**
- Docker Engine (recommended)
- Docker Compose
- Linux host (for systemd service control via Unix socket or sudo)
- UDP port 8125 available for StatsD metrics from goesrecv
- Port 8080 for HTTP server

---

*Stack analysis: 2026-02-14*
